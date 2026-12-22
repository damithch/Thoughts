import { after, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";

import {
  createAnchorNote,
  getAnchorNoteByDate,
  getAnchorStreak,
  getRecentAnchorNotes,
  getBehaviouralActivationEntriesByUser,
  deleteConversationSummary,
  createTask,
  updateTaskStatus,
  updateTask,
  deleteTask,
  moveOpenTasksToDate,
  getRecurringTasksByUser,
  createRecurringTask,
  updateRecurringTask,
  deleteRecurringTask,
  generateDailyTasksFromRecurring,
  createThought,
  createSessionNote,
  getSessionNotes,
  updateSessionNote,
  getConversationSummariesByUserAndDate,
  getConversationSummariesByUserMonth,
  getDailyCheckInsByUserAndDate,
  getDayRecordByUserAndDate,
  getTasksByUserAndDate,
  getThoughtsByUserAndDate,
  getThoughtByIdForUser,
  updateThought,
  deleteThought,
  upsertDayRecord,
  getUserById,
  getAttentionSessions,
  getAttentionStats,
  deleteAttentionSession,
  getWorryDataByUserAndDate,
  getTaskCompletionStats,
  getOverdueOpenTasks,
  getInboxOpenTaskCount,
  getSlippingOpenTasks,
} from "@/lib/db";
import {
  ATTENTION_SESSION_TYPES,
  computeAttentionInsights,
  parseDateRange,
  parseStatsRange,
} from "@/lib/attention/rules";
import { editAttentionSession, saveAttentionSession } from "@/lib/attention/service";
import { getTherapyReportData, parseSections } from "@/lib/reports/therapy-data";
import {
  addWorryEvidence,
  changeWorryModule,
  getWorryOverview,
  logPostponedWorry,
  recordWorryExperimentDay,
  startWorryModule,
} from "@/lib/worry/service";
import { computeDayStreak } from "@/lib/tasks/stats";
import { parseClockTime } from "@/lib/tasks/validation";
import type { NewTask, NewThought, NewRecurringTask, UpdateRecurringTask, TaskItem, Thought } from "@/lib/db";
import { pool } from "@/lib/db/client";
import { ensureInitialized } from "@/lib/db/init";
import { embedTexts } from "@/lib/gemini";
import { normalizeSessionNoteContent, SESSION_NOTE_LIMITS } from "@/lib/session-notes";
import { alertSupportByPush } from "@/lib/support";
import { EMOTIONS, LIFE_AREAS, resolveThoughtFields, THOUGHT_FIELD_LIMITS } from "@/lib/thought-fields";
import { getCurrentColomboDate, shiftColomboDate } from "@/lib/time";

const MCP_API_KEY_HEADER = "x-api-key";
const MCP_API_KEY_QUERY_PARAM = "api_key";
const MCP_JSON_RPC_VERSION = "2.0";
const MCP_PROTOCOL_VERSION = "2024-11-05";
const SERVER_NAME = "thoughts-mcp";
const SERVER_VERSION = "0.1.0";

type JsonObject = Record<string, unknown>;

type JsonRpcRequest = {
  jsonrpc?: string;
  id?: string | number | null;
  method?: string;
  params?: JsonObject;
};

type ToolDefinition = {
  name: string;
  description: string;
  inputSchema: JsonObject;
};

class McpInvalidParamsError extends Error {}

const TOOL_DEFINITIONS: ToolDefinition[] = [
  {
    name: "get_anchor_notes",
    description:
      "Fetch daily anchor notes ('What stayed true about you today?') and active streak for the user.",
    inputSchema: {
      type: "object",
      properties: {
        date: {
          type: "string",
          description: "Optional date in YYYY-MM-DD format to get a specific day's anchor note.",
          pattern: "^\\d{4}-\\d{2}-\\d{2}$",
        },
        limit: {
          type: "integer",
          description: "Optional maximum number of recent anchor notes to return (default 30).",
          minimum: 1,
          maximum: 100,
        },
      },
      additionalProperties: false,
    },
  },
  {
    name: "create_anchor_note",
    description:
      "Save the user's daily anchor note ('What stayed true about you today?') for a given date (defaults to today in Colombo time). Only one anchor note is allowed per day.",
    inputSchema: {
      type: "object",
      properties: {
        content: {
          type: "string",
          description: "A single sentence reflection answering 'What stayed true about you today?' (max 280 chars).",
        },
        date: {
          type: "string",
          description: "Optional date in YYYY-MM-DD format (defaults to current Colombo date).",
          pattern: "^\\d{4}-\\d{2}-\\d{2}$",
        },
      },
      required: ["content"],
      additionalProperties: false,
    },
  },
  {
    name: "get_daily_summary",
    description:
      "Fetch thoughts, tasks, daily check-ins, and mood summary for a single date.",
    inputSchema: {
      type: "object",
      properties: {
        date: {
          type: "string",
          description: "Date in YYYY-MM-DD format.",
          pattern: "^\\d{4}-\\d{2}-\\d{2}$",
        },
      },
      required: ["date"],
      additionalProperties: false,
    },
  },
  {
    name: "get_thoughts",
    description: "Fetch thoughts filtered by date, tag, or mood.",
    inputSchema: {
      type: "object",
      properties: {
        date: {
          type: "string",
          description: "Optional date in YYYY-MM-DD format.",
          pattern: "^\\d{4}-\\d{2}-\\d{2}$",
        },
        tag: {
          type: "string",
          description: "Optional tag match. Case-insensitive.",
        },
        mood: {
          type: "integer",
          description: "Optional exact mood filter from 1 to 10.",
          minimum: 1,
          maximum: 10,
        },
      },
      additionalProperties: false,
    },
  },
  {
    name: "get_conversation_logs",
    description: "Fetch Claude conversation logs filtered by date or month.",
    inputSchema: {
      type: "object",
      properties: {
        date: {
          type: "string",
          description: "Optional date in YYYY-MM-DD format.",
          pattern: "^\\d{4}-\\d{2}-\\d{2}$",
        },
        month: {
          type: "string",
          description: "Optional month in YYYY-MM format.",
          pattern: "^\\d{4}-\\d{2}$",
        },
      },
      additionalProperties: false,
    },
  },
  {
    name: "create_thought",
    description:
      "Insert a new journal thought into the database for the configured MCP user. Do not use this for Claude chat/session summaries; use create_conversation_log instead.",
    inputSchema: {
      type: "object",
      properties: {
        title: { type: "string" },
        emotions: {
          type: "array",
          items: { type: "string", enum: [...EMOTIONS] },
          minItems: 1,
          maxItems: THOUGHT_FIELD_LIMITS.emotions,
          description: "What the user felt, strongest first.",
        },
        lifeArea: {
          type: "string",
          enum: LIFE_AREAS.map((area) => area.key),
          description: LIFE_AREAS.map((area) => `${area.key} = ${area.label}`).join("; "),
        },
        trigger: {
          type: "string",
          maxLength: THOUGHT_FIELD_LIMITS.trigger,
          description: "The person, place or event that set the feeling off, in a few words. Leave out if there is none.",
        },
        category: { type: "string", description: "Deprecated: send emotions, lifeArea and trigger instead." },
        mood: { type: "integer", minimum: 1, maximum: 10 },
        tags: {
          type: "array",
          items: { type: "string" },
          description: "Specific topic labels. Do not repeat the emotions or life area here.",
        },
        conceptTags: { type: "array", items: { type: "string" } },
        summary: { type: "string", description: "1-2 short sentences in the first person, as the user." },
        body: { type: "string" },
        linkedBookIdeaId: { type: ["integer", "null"] },
        insightReflection: { type: "string" },
        requestId: {
          type: "string",
          description: "Optional idempotency key. Reusing it safely returns the original thought.",
          maxLength: 200,
        },
      },
      required: ["title", "emotions", "mood", "summary"],
      additionalProperties: false,
    },
  },
  {
    name: "update_thought",
    description:
      "Edit an existing journal thought by id (get_thoughts returns ids). Only the fields you send change; the rest stay as they are.",
    inputSchema: {
      type: "object",
      properties: {
        id: { type: "integer", minimum: 1, description: "The thought's id from get_thoughts." },
        title: { type: "string" },
        emotions: {
          type: "array",
          items: { type: "string", enum: [...EMOTIONS] },
          minItems: 1,
          maxItems: THOUGHT_FIELD_LIMITS.emotions,
          description: "What the user felt, strongest first.",
        },
        lifeArea: {
          type: "string",
          enum: LIFE_AREAS.map((area) => area.key),
          description: LIFE_AREAS.map((area) => `${area.key} = ${area.label}`).join("; "),
        },
        trigger: {
          type: "string",
          maxLength: THOUGHT_FIELD_LIMITS.trigger,
          description: "The person, place or event that set the feeling off. Send an empty string to clear it.",
        },
        mood: { type: "integer", minimum: 1, maximum: 10 },
        tags: {
          type: "array",
          items: { type: "string" },
          description: "Replaces the thought's tags.",
        },
        conceptTags: { type: "array", items: { type: "string" } },
        summary: { type: "string", description: "The short part of the entry." },
        body: { type: "string", description: "The long part of the entry. Send an empty string to clear it." },
        linkedBookIdeaId: { type: ["integer", "null"] },
        insightReflection: { type: "string" },
      },
      required: ["id"],
      additionalProperties: false,
    },
  },
  {
    name: "delete_thought",
    description:
      "Permanently delete a journal thought by id for the configured MCP user. It is also removed from journal search.",
    inputSchema: {
      type: "object",
      properties: {
        id: { type: "integer", minimum: 1, description: "The thought's id from get_thoughts." },
      },
      required: ["id"],
      additionalProperties: false,
    },
  },
  {
    name: "get_day_note",
    description:
      "Read the day record for a date: the morning intention, the end-of-day closing note and the end-of-day mood. Defaults to today (Asia/Colombo).",
    inputSchema: {
      type: "object",
      properties: {
        date: {
          type: "string",
          description: "Optional date in YYYY-MM-DD format. Defaults to today.",
          pattern: "^\\d{4}-\\d{2}-\\d{2}$",
        },
      },
      additionalProperties: false,
    },
  },
  {
    name: "save_day_note",
    description:
      "Close the day: save the end-of-day note and mood (and, if sent, the day's intention) for a date. Only the fields you send change; the rest of that day's record stays. Defaults to today (Asia/Colombo).",
    inputSchema: {
      type: "object",
      properties: {
        date: {
          type: "string",
          description: "Optional date in YYYY-MM-DD format. Defaults to today.",
          pattern: "^\\d{4}-\\d{2}-\\d{2}$",
        },
        note: { type: "string", description: "The end-of-day closing note. Replaces the day's existing note." },
        endOfDayMood: {
          type: ["integer", "null"],
          minimum: 1,
          maximum: 10,
          description: "End-of-day mood from 1 to 10, or null to clear it.",
        },
        intention: { type: "string", maxLength: 2000, description: "The day's intention. Replaces the existing one." },
      },
      additionalProperties: false,
    },
  },
  {
    name: "create_conversation_log",
    description:
      "Save a Claude conversation summary into the journal conversation log. Anything the user should raise with their therapist or doctor goes on the next-session list with add_session_note, not only in actionItems.",
    inputSchema: {
      type: "object",
      properties: {
        conversationDate: {
          type: "string",
          description: "Conversation date in YYYY-MM-DD format.",
          pattern: "^\\d{4}-\\d{2}-\\d{2}$",
        },
        title: { type: "string" },
        keyTopics: { type: "array", items: { type: "string" } },
        insights: { type: "string" },
        actionItems: { type: "array", items: { type: "string" } },
        moodContext: { type: ["integer", "null"], minimum: 1, maximum: 10 },
      },
      required: ["conversationDate", "title", "insights"],
      additionalProperties: false,
    },
  },
  {
    name: "get_tasks",
    description:
      "Fetch tasks and their status. Filter by one date, or a from/to date range, by status, or by words in the title. Returns up to 100 tasks (or `limit`).",
    inputSchema: {
      type: "object",
      properties: {
        date: {
          type: "string",
          description: "Optional scheduled date in YYYY-MM-DD format.",
          pattern: "^\\d{4}-\\d{2}-\\d{2}$",
        },
        from: { type: "string", description: "Range start (YYYY-MM-DD), inclusive.", pattern: "^\\d{4}-\\d{2}-\\d{2}$" },
        to: { type: "string", description: "Range end (YYYY-MM-DD), inclusive.", pattern: "^\\d{4}-\\d{2}-\\d{2}$" },
        status: {
          type: "string",
          enum: ["todo", "in_progress", "done", "skipped"],
        },
        query: { type: "string", description: "Words that must appear in the task title (case-insensitive)." },
        limit: { type: "integer", minimum: 1, maximum: 500 },
      },
      additionalProperties: false,
    },
  },
  {
    name: "get_behavioural_activation_entries",
    description:
      "Fetch behavioural activation worksheet entries, optionally filtered by date or completion status.",
    inputSchema: {
      type: "object",
      properties: {
        date: {
          type: "string",
          description: "Optional worksheet date in YYYY-MM-DD format.",
          pattern: "^\\d{4}-\\d{2}-\\d{2}$",
        },
        status: {
          type: "string",
          enum: ["pending", "completed"],
        },
      },
      additionalProperties: false,
    },
  },
  {
    name: "delete_conversation_log",
    description: "Delete a conversation log by id for the configured MCP user.",
    inputSchema: {
      type: "object",
      properties: {
        id: { type: "integer", minimum: 1 },
      },
      required: ["id"],
      additionalProperties: false,
    },
  },
  {
    name: "create_task",
    description: "Insert a new task into the database for the configured MCP user.",
    inputSchema: {
      type: "object",
      properties: {
        title: { type: "string" },
        priority: { type: "string", enum: ["low", "medium", "high"] },
        tags: { type: "array", items: { type: "string" } },
        note: { type: "string" },
        scheduledDate: {
          type: "string",
          description: "Scheduled date in YYYY-MM-DD format.",
          pattern: "^\\d{4}-\\d{2}-\\d{2}$",
        },
      },
      required: ["title", "scheduledDate"],
      additionalProperties: false,
    },
  },
  {
    name: "update_task_status",
    description: "Update the status of a daily task (todo, in_progress, done, skipped).",
    inputSchema: {
      type: "object",
      properties: {
        id: { type: "integer", minimum: 1, description: "ID of the task to update." },
        status: { type: "string", enum: ["todo", "in_progress", "done", "skipped"] },
      },
      required: ["id", "status"],
      additionalProperties: false,
    },
  },
  {
    name: "update_task",
    description: "Update details of an existing daily task (title, priority, status, tags, note, scheduled date).",
    inputSchema: {
      type: "object",
      properties: {
        id: { type: "integer", minimum: 1 },
        title: { type: "string" },
        priority: { type: "string", enum: ["low", "medium", "high"] },
        status: { type: "string", enum: ["todo", "in_progress", "done", "skipped"] },
        tags: { type: "array", items: { type: "string" } },
        note: { type: "string" },
        scheduledDate: {
          type: "string",
          pattern: "^\\d{4}-\\d{2}-\\d{2}$",
        },
      },
      required: ["id"],
      additionalProperties: false,
    },
  },
  {
    name: "delete_task",
    description: "Delete a daily task by ID.",
    inputSchema: {
      type: "object",
      properties: {
        id: { type: "integer", minimum: 1 },
      },
      required: ["id"],
      additionalProperties: false,
    },
  },
  {
    name: "roll_forward_tasks",
    description: "Move all open (todo / in_progress) one-off tasks from a source date to a target date. Routine (recurring) instances stay on their own day.",
    inputSchema: {
      type: "object",
      properties: {
        fromDate: { type: "string", pattern: "^\\d{4}-\\d{2}-\\d{2}$" },
        toDate: { type: "string", pattern: "^\\d{4}-\\d{2}-\\d{2}$" },
      },
      required: ["fromDate", "toDate"],
      additionalProperties: false,
    },
  },
  {
    name: "get_recurring_tasks",
    description: "Get all active and inactive recurring task templates for the user.",
    inputSchema: {
      type: "object",
      properties: {},
      additionalProperties: false,
    },
  },
  {
    name: "create_recurring_task",
    description: "Create a new recurring task rule/template.",
    inputSchema: {
      type: "object",
      properties: {
        title: { type: "string" },
        priority: { type: "string", enum: ["low", "medium", "high"] },
        tags: { type: "array", items: { type: "string" } },
        note: { type: "string" },
        daysOfWeek: {
          type: "array",
          items: { type: "string", enum: ["sun", "mon", "tue", "wed", "thu", "fri", "sat"] },
        },
        startDate: { type: "string", pattern: "^\\d{4}-\\d{2}-\\d{2}$" },
        endDate: { type: ["string", "null"], pattern: "^\\d{4}-\\d{2}-\\d{2}$" },
      },
      required: ["title", "startDate", "daysOfWeek"],
      additionalProperties: false,
    },
  },
  {
    name: "apply_recurring_tasks",
    description: "Auto-generate daily tasks for a specific date from active recurring templates.",
    inputSchema: {
      type: "object",
      properties: {
        date: { type: "string", pattern: "^\\d{4}-\\d{2}-\\d{2}$" },
      },
      required: ["date"],
      additionalProperties: false,
    },
  },
  {
    name: "search_journal",
    description:
      "Semantically search the user's journal entries, thoughts, conversation summaries, and daily reflections using vector similarity. Returns relevant excerpts with metadata for the assistant to synthesize an answer. Use for open-ended, thematic, or cross-date questions that get_thoughts/get_daily_summary/get_tasks can't answer directly.",
    inputSchema: {
      type: "object",
      properties: {
        query: {
          type: "string",
          description: "Natural language question or topic to search for.",
        },
        k: {
          type: "integer",
          description: "Number of excerpts to retrieve (default 6, max 50).",
          minimum: 1,
          maximum: 50,
        },
      },
      required: ["query"],
      additionalProperties: false,
    },
  },
  {
    name: "create_attention_session",
    description:
      "Log an attention-training session (CCI What? Me Worry!?! module 4). Two kinds: 'mundane_task' (an everyday task done with full attention; rate how much attention was on yourself/your thoughts before and after, 0-100 — task focus is computed as 100 minus that) and 'meditation' (observe, belly breathing, whole-body breathing). Mind-wandering is an expected part of the practice, never a failure: the skill is noticing and gently returning. Set completeTask to tick off today's matching attention/breathing task.",
    inputSchema: {
      type: "object",
      properties: {
        sessionType: { type: "string", enum: ["mundane_task", "meditation"] },
        taskName: { type: "string", description: "The everyday task, e.g. 'Walking to campus'. Defaults to 'Breathing meditation' for meditation." },
        durationMinutes: { type: "integer", minimum: 1, maximum: 120 },
        selfFocusBefore: { type: "integer", minimum: 0, maximum: 100, description: "Mundane task only: % of attention on self/thoughts before." },
        selfFocusAfter: { type: "integer", minimum: 0, maximum: 100, description: "Mundane task only: % of attention on self/thoughts after." },
        anchorsUsed: {
          type: "array",
          items: { type: "string", enum: ["touch", "sight", "hearing", "smell", "taste"] },
          description: "Mundane task only: senses used to bring attention back.",
        },
        moodBefore: { type: "integer", minimum: 1, maximum: 10 },
        moodAfter: { type: "integer", minimum: 1, maximum: 10 },
        comments: { type: "string", description: "What was noticed; whether the wander was caught and attention redirected." },
        entryDate: { type: "string", pattern: "^\\d{4}-\\d{2}-\\d{2}$", description: "Defaults to today (Asia/Colombo). Not in the future." },
        completeTask: { type: "boolean", description: "Also mark the matching open daily task as done." },
      },
      required: ["sessionType", "durationMinutes"],
      additionalProperties: false,
    },
  },
  {
    name: "get_attention_sessions",
    description: "Fetch attention-training sessions, newest first, optionally filtered by date range and type.",
    inputSchema: {
      type: "object",
      properties: {
        from: { type: "string", pattern: "^\\d{4}-\\d{2}-\\d{2}$" },
        to: { type: "string", pattern: "^\\d{4}-\\d{2}-\\d{2}$" },
        type: { type: "string", enum: ["mundane_task", "meditation"] },
        limit: { type: "integer", minimum: 1, maximum: 500 },
      },
      additionalProperties: false,
    },
  },
  {
    name: "get_attention_stats",
    description:
      "Attention-training progress for the last 7 or 30 days: sessions per day, total minutes, average task-focus change, days with both kinds of practice, and the current streak. Describe progress supportively; quiet days are rest days.",
    inputSchema: {
      type: "object",
      properties: {
        range: { type: "string", enum: ["7d", "30d"] },
      },
      additionalProperties: false,
    },
  },
  {
    name: "update_attention_session",
    description:
      "Change fields of an attention-training session (only the fields you send change). Same rules as create_attention_session; task focus is always 100 minus self focus.",
    inputSchema: {
      type: "object",
      properties: {
        id: { type: "integer", minimum: 1 },
        sessionType: { type: "string", enum: ["mundane_task", "meditation"] },
        taskName: { type: "string" },
        durationMinutes: { type: "integer", minimum: 1, maximum: 120 },
        selfFocusBefore: { type: ["integer", "null"], minimum: 0, maximum: 100 },
        selfFocusAfter: { type: ["integer", "null"], minimum: 0, maximum: 100 },
        anchorsUsed: { type: ["array", "null"], items: { type: "string", enum: ["touch", "sight", "hearing", "smell", "taste"] } },
        moodBefore: { type: ["integer", "null"], minimum: 1, maximum: 10 },
        moodAfter: { type: ["integer", "null"], minimum: 1, maximum: 10 },
        comments: { type: "string" },
        entryDate: { type: "string", pattern: "^\\d{4}-\\d{2}-\\d{2}$" },
      },
      required: ["id"],
      additionalProperties: false,
    },
  },
  {
    name: "delete_attention_session",
    description: "Delete an attention-training session by id.",
    inputSchema: {
      type: "object",
      properties: { id: { type: "integer", minimum: 1 } },
      required: ["id"],
      additionalProperties: false,
    },
  },
  {
    name: "get_attention_insights",
    description:
      "Analyse attention training over a date range (default last 30 days, max 92): average task focus before/after and its change, earlier vs later sessions, per everyday task, which senses helped most, meditation minutes and mood change, practice by weekday, and recent notes. Wandering is part of the practice; describe results supportively.",
    inputSchema: {
      type: "object",
      properties: {
        from: { type: "string", pattern: "^\\d{4}-\\d{2}-\\d{2}$" },
        to: { type: "string", pattern: "^\\d{4}-\\d{2}-\\d{2}$" },
      },
      additionalProperties: false,
    },
  },
  {
    name: "get_therapy_report",
    description:
      "The therapy homework report as data for a date range (default last 7 days, max 92): the next-session list (open notes, and those discussed in the range), attention training (insights + every session) and worry postponement (belief, evidence, experiment days, postponed worries). The same content as the PDF at /api/reports/therapy.",
    inputSchema: {
      type: "object",
      properties: {
        from: { type: "string", pattern: "^\\d{4}-\\d{2}-\\d{2}$" },
        to: { type: "string", pattern: "^\\d{4}-\\d{2}-\\d{2}$" },
        sections: { type: "array", items: { type: "string", enum: ["session", "attention", "worry"] } },
      },
      additionalProperties: false,
    },
  },
  {
    name: "update_recurring_task",
    description:
      "Change a recurring task (routine). Only the fields you send change. Set isActive false to pause it; remindAt \"HH:MM\" sets the phone reminder, null removes it.",
    inputSchema: {
      type: "object",
      properties: {
        id: { type: "integer", minimum: 1 },
        title: { type: "string" },
        priority: { type: "string", enum: ["low", "medium", "high"] },
        tags: { type: "array", items: { type: "string" } },
        note: { type: "string" },
        isActive: { type: "boolean" },
        daysOfWeek: { type: "array", items: { type: "string", enum: ["sun", "mon", "tue", "wed", "thu", "fri", "sat"] } },
        startDate: { type: "string", pattern: "^\\d{4}-\\d{2}-\\d{2}$" },
        endDate: { type: ["string", "null"], pattern: "^\\d{4}-\\d{2}-\\d{2}$" },
        remindAt: { type: ["string", "null"], pattern: "^([01]?\\d|2[0-3]):[0-5]\\d$" },
      },
      required: ["id"],
      additionalProperties: false,
    },
  },
  {
    name: "delete_recurring_task",
    description: "Delete a recurring task (routine). Tasks it already created stay as one-off tasks.",
    inputSchema: {
      type: "object",
      properties: { id: { type: "integer", minimum: 1 } },
      required: ["id"],
      additionalProperties: false,
    },
  },
  {
    name: "get_task_stats",
    description:
      "Task progress for the last N days (default 14, max 90): completion % per day (skipped tasks left out), overall rate, current and best streak of fully completed days, overdue open tasks, Inbox size and tasks that keep getting pushed back.",
    inputSchema: {
      type: "object",
      properties: { days: { type: "integer", minimum: 1, maximum: 90 } },
      additionalProperties: false,
    },
  },
  {
    name: "get_session_notes",
    description:
      "The user's 'for my next session' list: things to bring up with their therapist. Open notes first, then discussed ones.",
    inputSchema: {
      type: "object",
      properties: { status: { type: "string", enum: ["open", "discussed", "all"], description: "Defaults to open." } },
      additionalProperties: false,
    },
  },
  {
    name: "add_session_note",
    description:
      "Add something to the user's 'for my next session' list. Use it whenever the user says they want to tell, ask or discuss something with their therapist, counsellor or doctor, or when a conversation surfaces something worth raising there. One short first-person sentence per note. Adding the same open note twice returns the existing one.",
    inputSchema: {
      type: "object",
      properties: {
        content: { type: "string", description: `What to bring up (max ${SESSION_NOTE_LIMITS.content} characters).` },
        thoughtId: { type: "integer", description: "Optional id of the journal thought it came from." },
      },
      required: ["content"],
      additionalProperties: false,
    },
  },
  {
    name: "update_session_note",
    description: "Change a next-session note's text, or mark it discussed (true) or open again (false).",
    inputSchema: {
      type: "object",
      properties: { id: { type: "integer" }, content: { type: "string" }, discussed: { type: "boolean" } },
      required: ["id"],
      additionalProperties: false,
    },
  },
  {
    name: "get_worry_module",
    description:
      "The current worry postponement experiment (CCI What? Me Worry!?!): the worry belief being tested and belief % before/after, the daily thinking-time plan, prediction, evidence for and against, experiment days with controllability (0-10), today's postponed worries and progress (day number, totals, controllability trend). Falls back to the most recent experiment if none is running.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
  },
  {
    name: "log_postponed_worry",
    description:
      "Park a worry that just came up so it can wait for the daily thinking time instead of being worried about now. Use for a sudden worry the user mentions. Needs a running experiment (see start_worry_module). Returns the thinking-time plan so you can remind the user when to come back to it.",
    inputSchema: {
      type: "object",
      properties: {
        content: { type: "string", description: "The worry in a few words (max 300 characters)." },
        date: { type: "string", pattern: "^\\d{4}-\\d{2}-\\d{2}$", description: "Defaults to today (Asia/Colombo). Not in the future." },
      },
      required: ["content"],
      additionalProperties: false,
    },
  },
  {
    name: "record_worry_experiment_day",
    description:
      "Record (or update) one day of the worry postponement experiment: what happened when worries were postponed, notes from thinking time, and how controllable the worry felt (0 = not at all, 10 = completely). Fields you leave out keep what was already recorded for that day.",
    inputSchema: {
      type: "object",
      properties: {
        date: { type: "string", pattern: "^\\d{4}-\\d{2}-\\d{2}$", description: "Defaults to today (Asia/Colombo)." },
        whatHappened: { type: "string" },
        thinkingTimeNotes: { type: "string" },
        controllability: { type: "integer", minimum: 0, maximum: 10 },
      },
      additionalProperties: false,
    },
  },
  {
    name: "update_worry_module",
    description:
      "Change the running worry postponement experiment. Only the fields you send change: belief text or belief % before/after (0-100), thinking-time start (HH:MM), duration (5, 10, 15, 20 or 30 min) and place, prediction and its confidence (0-10), reflection, and status (completed or abandoned to finish it).",
    inputSchema: {
      type: "object",
      properties: {
        beliefText: { type: "string" },
        beliefBeforePct: { type: ["integer", "null"], minimum: 0, maximum: 100 },
        beliefAfterPct: { type: ["integer", "null"], minimum: 0, maximum: 100 },
        thinkingTimeStart: { type: "string", pattern: "^([01]?\\d|2[0-3]):[0-5]\\d$" },
        thinkingTimeDuration: { type: "integer", enum: [5, 10, 15, 20, 30] },
        thinkingTimePlace: { type: "string" },
        predictionText: { type: "string" },
        predictionConfidence: { type: ["integer", "null"], minimum: 0, maximum: 10 },
        reflectionText: { type: "string" },
        status: { type: "string", enum: ["active", "completed", "abandoned"] },
      },
      additionalProperties: false,
    },
  },
  {
    name: "add_worry_evidence",
    description:
      "Add a piece of evidence to the running worry experiment: 'for' supports the worry belief, 'against' goes against it.",
    inputSchema: {
      type: "object",
      properties: {
        side: { type: "string", enum: ["for", "against"] },
        content: { type: "string", description: "The evidence in a sentence (max 500 characters)." },
      },
      required: ["side", "content"],
      additionalProperties: false,
    },
  },
  {
    name: "start_worry_module",
    description:
      "Start a new worry postponement experiment with the worry belief to test (e.g. 'Worrying helps me prepare') and optionally how strongly it is believed (0-100%). Only one can run at a time.",
    inputSchema: {
      type: "object",
      properties: {
        beliefText: { type: "string" },
        beliefBeforePct: { type: "integer", minimum: 0, maximum: 100 },
      },
      required: ["beliefText"],
      additionalProperties: false,
    },
  },
];

function jsonRpcResult(id: JsonRpcRequest["id"], result: JsonObject) {
  return NextResponse.json({
    jsonrpc: MCP_JSON_RPC_VERSION,
    id: id ?? null,
    result,
  });
}

function jsonRpcError(
  id: JsonRpcRequest["id"],
  code: number,
  message: string,
  status: number,
  data?: JsonObject,
) {
  return NextResponse.json(
    {
      jsonrpc: MCP_JSON_RPC_VERSION,
      id: id ?? null,
      error: {
        code,
        message,
        ...(data ? { data } : {}),
      },
    },
    { status },
  );
}

function normalizeDate(value: unknown) {
  const date = typeof value === "string" ? value.trim() : "";
  return /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : null;
}

function normalizeOptionalString(value: unknown) {
  if (typeof value !== "string") {
    return "";
  }

  return value.trim();
}

function normalizeStringArray(value: unknown) {
  if (!Array.isArray(value)) {
    return [];
  }

  return Array.from(
    new Set(
      value
        .filter((entry): entry is string => typeof entry === "string")
        .map((entry) => entry.trim().toLowerCase())
        .filter(Boolean),
    ),
  ).slice(0, 8);
}

function normalizeMood(value: unknown) {
  if (typeof value !== "number" || !Number.isInteger(value) || value < 1 || value > 10) {
    return null;
  }

  return value;
}

function normalizeStatus(value: unknown) {
  return value === "todo" ||
    value === "in_progress" ||
    value === "done" ||
    value === "skipped"
    ? value
    : null;
}

function normalizePriority(value: unknown) {
  return value === "low" || value === "medium" || value === "high" ? value : "medium";
}

function normalizeActivationStatus(value: unknown) {
  return value === "pending" || value === "completed" ? value : null;
}

function normalizeMonth(value: unknown) {
  const month = typeof value === "string" ? value.trim() : "";
  return /^\d{4}-\d{2}$/.test(month) ? month : null;
}

function isConversationSummaryLikeThought(input: {
  title: string;
  category: string;
  tags: string[];
  summary: string;
  body: string;
}) {
  const categoryLooksLikeConversation =
    input.category.toLowerCase() === "claude conversation log" ||
    input.category.toLowerCase() === "conversation summary log";

  const titleLooksLikeConversation =
    input.title.toLowerCase().startsWith("claude conversation log:");

  return categoryLooksLikeConversation || titleLooksLikeConversation;
}

function formatToolResult(data: JsonObject) {
  return {
    content: [
      {
        type: "text",
        text: JSON.stringify(data, null, 2),
      },
    ],
    structuredContent: data,
  };
}

function averageMood(thoughts: Thought[], checkIns: Array<{ mood: number }>, dayMood: number | null) {
  const values = [
    ...thoughts.map((thought) => thought.mood),
    ...checkIns.map((checkIn) => checkIn.mood),
    ...(dayMood === null ? [] : [dayMood]),
  ];

  if (values.length === 0) {
    return null;
  }

  return Number((values.reduce((sum, value) => sum + value, 0) / values.length).toFixed(1));
}

async function requireMcpUser() {
  const userIdValue = process.env.MCP_USER_ID;

  if (!userIdValue) {
    throw new Error("MCP_USER_ID is not configured.");
  }

  const userId = Number(userIdValue);

  if (!Number.isInteger(userId) || userId <= 0) {
    throw new Error("MCP_USER_ID must be a positive integer.");
  }

  const user = await getUserById(userId);

  if (!user) {
    throw new Error("Configured MCP user was not found.");
  }

  return user;
}

async function listThoughtsForUser(userId: number, filters: { date?: string | null; tag?: string; mood?: number | null }) {
  await ensureInitialized();

  const clauses = ["t.user_id = $1"];
  const values: unknown[] = [userId];

  if (filters.date) {
    values.push(filters.date);
    clauses.push(`(t.created_at AT TIME ZONE 'Asia/Colombo')::date = $${values.length}::date`);
  }

  if (filters.tag) {
    values.push(filters.tag.toLowerCase());
    clauses.push(`EXISTS (
      SELECT 1
      FROM unnest(t.tags) AS tag
      WHERE lower(tag) = $${values.length}
    )`);
  }

  if (filters.mood !== null && filters.mood !== undefined) {
    values.push(filters.mood);
    clauses.push(`t.mood = $${values.length}`);
  }

  const { rows } = await pool.query<Thought>(
    `
      SELECT t.id, t.title, t.category, t.emotions, t.life_area, t.trigger_text AS "trigger",
             t.excerpt AS summary, t.body, t.user_id, t.created_at,
             t.updated_at, t.mood, t.tags,
             COALESCE(
               ARRAY_AGG(DISTINCT ct.name) FILTER (WHERE ct.name IS NOT NULL),
               ARRAY[]::TEXT[]
             ) AS concept_tags,
             il.book_idea_id AS linked_book_idea_id,
             b.title AS linked_book_title,
             bi.idea_text AS linked_idea_text,
             il.reflection AS insight_reflection
      FROM thoughts t
      LEFT JOIN thought_concept_tags tct ON tct.thought_id = t.id
      LEFT JOIN concept_tags ct ON ct.id = tct.concept_tag_id
      LEFT JOIN insight_logs il ON il.thought_id = t.id
      LEFT JOIN book_ideas bi ON bi.id = il.book_idea_id
      LEFT JOIN books b ON b.id = bi.book_id
      WHERE ${clauses.join(" AND ")}
      GROUP BY t.id, il.book_idea_id, b.title, bi.idea_text, il.reflection
      ORDER BY t.created_at DESC, t.id DESC
      LIMIT 100
    `,
    values,
  );

  return rows;
}

async function listTasksForUser(
  userId: number,
  filters: { date?: string | null; from?: string | null; to?: string | null; status?: string | null; query?: string | null; limit?: number },
) {
  await ensureInitialized();

  const clauses = ["user_id = $1"];
  const values: unknown[] = [userId];

  if (filters.date) {
    values.push(filters.date);
    clauses.push(`scheduled_date = $${values.length}::date`);
  }

  if (filters.from) {
    values.push(filters.from);
    clauses.push(`scheduled_date >= $${values.length}::date`);
  }

  if (filters.to) {
    values.push(filters.to);
    clauses.push(`scheduled_date <= $${values.length}::date`);
  }

  if (filters.query) {
    values.push(`%${filters.query.replace(/[\\%_]/g, (char) => `\\${char}`)}%`);
    clauses.push(`title ILIKE $${values.length}`);
  }

  if (filters.status) {
    values.push(filters.status);
    clauses.push(`status = $${values.length}`);
  }

  const { rows } = await pool.query<TaskItem>(
    `
      SELECT id, title, status, priority, tags, note,
             TO_CHAR(scheduled_date, 'YYYY-MM-DD') AS scheduled_date,
             recurring_task_id, rollover_count,
             user_id, created_at, updated_at, started_at, completed_at
      FROM daily_tasks
      WHERE ${clauses.join(" AND ")}
      ORDER BY scheduled_date DESC,
        CASE priority
          WHEN 'high' THEN 1
          WHEN 'medium' THEN 2
          ELSE 3
        END,
        created_at ASC,
        id ASC
      LIMIT ${Math.min(Math.max(1, filters.limit ?? 100), 500)}
    `,
    values,
  );

  return rows;
}

async function listBehaviouralActivationEntriesForUser(
  userId: number,
  filters: { date?: string | null; status?: "pending" | "completed" | null },
) {
  const entries = await getBehaviouralActivationEntriesByUser(userId);

  return entries.filter((entry) => {
    if (filters.date && entry.entry_date !== filters.date) {
      return false;
    }

    if (filters.status && entry.status !== filters.status) {
      return false;
    }

    return true;
  });
}

async function createConversationLogViaApi(request: Request, args: JsonObject) {
  const expectedApiKey = process.env.MCP_API_KEY;

  if (!expectedApiKey) {
    throw new Error("MCP_API_KEY is not configured.");
  }

  const response = await fetch(new URL("/api/conversations/create", request.url), {
    method: "POST",
    headers: {
      "content-type": "application/json",
      [MCP_API_KEY_HEADER]: expectedApiKey,
    },
    body: JSON.stringify({
      conversationDate: normalizeDate(args.conversationDate),
      title: normalizeOptionalString(args.title),
      keyTopics: normalizeStringArray(args.keyTopics),
      insights: normalizeOptionalString(args.insights),
      actionItems: normalizeStringArray(args.actionItems),
      moodContext: args.moodContext === undefined ? null : normalizeMood(args.moodContext),
    }),
  });

  const payload = (await response.json()) as {
    error?: string;
    created?: boolean;
    conversation?: JsonObject;
  };

  if (!response.ok) {
    throw new Error(payload.error ?? "Conversation log API request failed.");
  }

  return payload;
}

async function handleToolCall(name: string, args: JsonObject, userId: number, request: Request) {
  if (name === "get_anchor_notes") {
    const date = args.date === undefined ? null : normalizeDate(args.date);
    const limit =
      typeof args.limit === "number" && Number.isInteger(args.limit) && args.limit > 0
        ? Math.min(args.limit, 100)
        : 30;

    const today = getCurrentColomboDate();
    const streak = await getAnchorStreak(userId, today);

    if (date) {
      const note = await getAnchorNoteByDate(userId, date);
      return formatToolResult({
        date,
        note,
        streak,
      });
    }

    const notes = await getRecentAnchorNotes(userId, limit);
    return formatToolResult({
      count: notes.length,
      streak,
      notes,
    });
  }

  if (name === "create_anchor_note") {
    const rawContent = normalizeOptionalString(args.content);
    if (!rawContent) {
      throw new Error("create_anchor_note requires a non-empty content string.");
    }

    const content = rawContent.replace(/[\r\n]+/g, " ").trim().slice(0, 280);
    const date =
      args.date === undefined ? getCurrentColomboDate() : normalizeDate(args.date);

    if (!date) {
      throw new Error("create_anchor_note date must be in YYYY-MM-DD format.");
    }

    const note = await createAnchorNote({
      userId,
      date,
      content,
    });

    const streak = await getAnchorStreak(userId, date);

    return formatToolResult({
      created: true,
      note,
      streak,
    });
  }

  if (name === "get_daily_summary") {
    const date = normalizeDate(args.date);

    if (!date) {
      throw new Error("get_daily_summary requires a valid date in YYYY-MM-DD format.");
    }

    const [thoughts, tasks, dayRecord, checkIns, attentionSessions, worry] = await Promise.all([
      getThoughtsByUserAndDate(userId, date),
      getTasksByUserAndDate(userId, date),
      getDayRecordByUserAndDate(userId, date),
      getDailyCheckInsByUserAndDate(userId, date),
      getAttentionSessions(userId, { from: date, to: date }),
      getWorryDataByUserAndDate(userId, date),
    ]);
    const attentionInsights = computeAttentionInsights(attentionSessions, date, date);

    const taskCounts = tasks.reduce(
      (acc, task) => {
        acc[task.status] += 1;
        return acc;
      },
      { todo: 0, in_progress: 0, done: 0, skipped: 0 },
    );

    return formatToolResult({
      date,
      summary: {
        thoughtCount: thoughts.length,
        taskCount: tasks.length,
        checkInCount: checkIns.length,
        averageMood: averageMood(thoughts, checkIns, dayRecord?.end_of_day_mood ?? null),
        taskCounts,
        attention: {
          sessions: attentionInsights.sessionCount,
          taskSessions: attentionInsights.mundaneCount,
          meditations: attentionInsights.meditationCount,
          minutes: attentionInsights.totalMinutes,
          avgTaskFocusChange: attentionInsights.focus.avgChange,
        },
        worryPostponedCount: worry.postponed_items.length,
      },
      dayRecord,
      thoughts,
      tasks,
      checkIns,
      attentionSessions,
      worryPostponement: worry.module ? worry : null,
    });
  }

  if (name === "get_thoughts") {
    const date = args.date === undefined ? null : normalizeDate(args.date);
    const tag = normalizeOptionalString(args.tag);
    const mood = args.mood === undefined ? null : normalizeMood(args.mood);

    if (args.date !== undefined && !date) {
      throw new Error("get_thoughts date must be in YYYY-MM-DD format.");
    }

    if (args.mood !== undefined && mood === null) {
      throw new Error("get_thoughts mood must be an integer from 1 to 10.");
    }

    const thoughts = await listThoughtsForUser(userId, { date, tag, mood });

    return formatToolResult({
      filters: {
        date,
        tag: tag || null,
        mood,
      },
      count: thoughts.length,
      thoughts,
    });
  }

  if (name === "get_conversation_logs") {
    const date = args.date === undefined ? null : normalizeDate(args.date);
    const month = args.month === undefined ? null : normalizeMonth(args.month);

    if (args.date !== undefined && !date) {
      throw new Error("get_conversation_logs date must be in YYYY-MM-DD format.");
    }

    if (args.month !== undefined && !month) {
      throw new Error("get_conversation_logs month must be in YYYY-MM format.");
    }

    if (date && month) {
      throw new Error("get_conversation_logs accepts either date or month, not both.");
    }

    const conversationLogs = date
      ? await getConversationSummariesByUserAndDate(userId, date)
      : await getConversationSummariesByUserMonth(
          userId,
          month ?? new Date().toISOString().slice(0, 7),
        );

    return formatToolResult({
      filters: {
        date,
        month,
      },
      count: conversationLogs.length,
      conversationLogs,
    });
  }

  if (name === "create_thought") {
    const title = normalizeOptionalString(args.title);
    const thoughtTags = normalizeStringArray(args.tags);
    // emotions / lifeArea / trigger; an older prompt that only sends a category still works.
    const fields = resolveThoughtFields(args, thoughtTags);
    const category = fields?.category ?? "";
    const summary = normalizeOptionalString(args.summary);
    const body = normalizeOptionalString(args.body) ?? "";
    const insightReflection = normalizeOptionalString(args.insightReflection);
    const mood = normalizeMood(args.mood);
    const linkedBookIdeaId =
      args.linkedBookIdeaId === null
        ? null
        : typeof args.linkedBookIdeaId === "number" &&
            Number.isInteger(args.linkedBookIdeaId) &&
            args.linkedBookIdeaId > 0
          ? args.linkedBookIdeaId
          : null;

    if (!title || !category || !summary || mood === null) {
      throw new McpInvalidParamsError(
        `create_thought requires title, emotions (1-${THOUGHT_FIELD_LIMITS.emotions} of: ${EMOTIONS.join(", ")}), mood, and summary.`,
      );
    }

    if (linkedBookIdeaId) {
      const linkedIdea = await pool.query(
        `
          SELECT bi.id
          FROM book_ideas bi
          JOIN books b ON b.id = bi.book_id
          WHERE bi.id = $1 AND b.user_id = $2
          LIMIT 1
        `,
        [linkedBookIdeaId, userId],
      );

      if (linkedIdea.rowCount !== 1) {
        throw new McpInvalidParamsError(
          "create_thought linkedBookIdeaId must belong to the configured MCP user.",
        );
      }
    }

    const input: NewThought = {
      title,
      category,
      emotions: fields?.emotions,
      lifeArea: fields?.lifeArea,
      trigger: fields?.trigger,
      mood,
      tags: thoughtTags,
      conceptTags: normalizeStringArray(args.conceptTags),
      summary,
      body,
      linkedBookIdeaId,
      insightReflection,
      userId,
      requestId: normalizeOptionalString(args.requestId),
    };

    if (
      isConversationSummaryLikeThought({
        title: input.title,
        category: input.category,
        tags: input.tags,
        summary: input.summary,
        body: input.body,
      })
    ) {
      throw new McpInvalidParamsError(
        "create_thought rejected input that looks like a Claude chat/session summary. Use create_conversation_log for conversation summaries.",
      );
    }

    await createThought(input);

    // A very low entry may start a rough patch: tell the phone (after the response is sent).
    if (input.mood <= 2) {
      after(() => alertSupportByPush(input.userId));
    }

    return formatToolResult({
      created: true,
      thought: {
        title: input.title,
        emotions: fields?.emotions ?? [],
        lifeArea: fields?.lifeArea ?? "",
        trigger: fields?.trigger ?? "",
        mood: input.mood,
        tags: input.tags,
        conceptTags: input.conceptTags,
      },
    });
  }

  if (name === "update_thought") {
    const id = typeof args.id === "number" && Number.isInteger(args.id) && args.id > 0 ? args.id : null;

    if (id === null) {
      throw new McpInvalidParamsError("update_thought requires a positive integer id.");
    }

    const existing = await getThoughtByIdForUser(id, userId);

    if (!existing) {
      throw new Error("Thought was not found for the configured MCP user.");
    }

    const has = (field: string) => args[field] !== undefined;
    const title = has("title") ? normalizeOptionalString(args.title).slice(0, 200) : existing.title;
    const tags = has("tags") ? normalizeStringArray(args.tags) : existing.tags;
    // Only the fields sent change, as in the app's own edit.
    const sendsFields = ["emotions", "lifeArea", "trigger"].some(has);
    const fields = sendsFields
      ? resolveThoughtFields(
          {
            emotions: has("emotions") ? args.emotions : existing.emotions,
            lifeArea: has("lifeArea") ? args.lifeArea : existing.life_area,
            trigger: has("trigger") ? args.trigger : existing.trigger,
            category: existing.category,
          },
          tags,
        )
      : null;
    const category = sendsFields ? fields?.category : existing.category;
    const mood = has("mood") ? normalizeMood(args.mood) : existing.mood;
    const summary = has("summary") ? normalizeOptionalString(args.summary) : existing.summary;
    const body = has("body") ? normalizeOptionalString(args.body) : existing.body;

    if (!title || !category || mood === null || !summary) {
      throw new McpInvalidParamsError(
        `update_thought needs a non-empty title and summary, a mood from 1 to 10, and at least one emotion (of: ${EMOTIONS.join(", ")}).`,
      );
    }

    let linkedBookIdeaId = existing.linked_book_idea_id;

    if (has("linkedBookIdeaId")) {
      linkedBookIdeaId =
        typeof args.linkedBookIdeaId === "number" && Number.isInteger(args.linkedBookIdeaId) && args.linkedBookIdeaId > 0
          ? args.linkedBookIdeaId
          : null;

      if (linkedBookIdeaId) {
        const linkedIdea = await pool.query(
          `
            SELECT bi.id
            FROM book_ideas bi
            JOIN books b ON b.id = bi.book_id
            WHERE bi.id = $1 AND b.user_id = $2
            LIMIT 1
          `,
          [linkedBookIdeaId, userId],
        );

        if (linkedIdea.rowCount !== 1) {
          throw new McpInvalidParamsError(
            "update_thought linkedBookIdeaId must belong to the configured MCP user.",
          );
        }
      }
    }

    const updated = await updateThought({
      id,
      userId,
      title,
      category,
      emotions: fields?.emotions,
      lifeArea: fields?.lifeArea,
      trigger: fields?.trigger,
      mood,
      summary,
      body,
      tags,
      conceptTags: has("conceptTags") ? normalizeStringArray(args.conceptTags) : existing.concept_tags,
      linkedBookIdeaId,
      insightReflection: has("insightReflection")
        ? normalizeOptionalString(args.insightReflection)
        : (existing.insight_reflection ?? ""),
    });

    if (!updated) {
      throw new Error("Thought was not found or could not be updated.");
    }

    return formatToolResult({
      updated: true,
      thought: await getThoughtByIdForUser(id, userId),
    });
  }

  if (name === "delete_thought") {
    const id = typeof args.id === "number" && Number.isInteger(args.id) && args.id > 0 ? args.id : null;

    if (id === null) {
      throw new McpInvalidParamsError("delete_thought requires a positive integer id.");
    }

    const deleted = await deleteThought({ id, userId });

    if (!deleted) {
      throw new Error("Thought was not found or could not be deleted.");
    }

    return formatToolResult({ deleted: true, id });
  }

  if (name === "get_day_note") {
    const date = args.date === undefined ? getCurrentColomboDate() : normalizeDate(args.date);

    if (!date) {
      throw new McpInvalidParamsError("get_day_note date must be in YYYY-MM-DD format.");
    }

    return formatToolResult({
      date,
      dayRecord: await getDayRecordByUserAndDate(userId, date),
    });
  }

  if (name === "save_day_note") {
    const date = args.date === undefined ? getCurrentColomboDate() : normalizeDate(args.date);

    if (!date) {
      throw new McpInvalidParamsError("save_day_note date must be in YYYY-MM-DD format.");
    }

    if (args.note === undefined && args.endOfDayMood === undefined && args.intention === undefined) {
      throw new McpInvalidParamsError("save_day_note needs at least one of note, endOfDayMood or intention.");
    }

    const endOfDayMood =
      args.endOfDayMood === undefined || args.endOfDayMood === null ? null : normalizeMood(args.endOfDayMood);

    if (args.endOfDayMood !== undefined && args.endOfDayMood !== null && endOfDayMood === null) {
      throw new McpInvalidParamsError("save_day_note endOfDayMood must be an integer from 1 to 10, or null.");
    }

    // The app saves the whole day record at once, so keep whatever was not sent.
    const existing = await getDayRecordByUserAndDate(userId, date);

    await upsertDayRecord({
      userId,
      entryDate: date,
      intention:
        args.intention !== undefined
          ? normalizeOptionalString(args.intention).slice(0, 2000)
          : (existing?.intention ?? ""),
      note: args.note !== undefined ? normalizeOptionalString(args.note) : (existing?.note ?? ""),
      endOfDayMood: args.endOfDayMood !== undefined ? endOfDayMood : (existing?.end_of_day_mood ?? null),
    });

    return formatToolResult({
      saved: true,
      date,
      dayRecord: await getDayRecordByUserAndDate(userId, date),
    });
  }

  if (name === "get_tasks") {
    const date = args.date === undefined ? null : normalizeDate(args.date);
    const status = args.status === undefined ? null : normalizeStatus(args.status);

    if (args.date !== undefined && !date) {
      throw new Error("get_tasks date must be in YYYY-MM-DD format.");
    }

    if (args.status !== undefined && !status) {
      throw new Error("get_tasks status must be one of todo, in_progress, done, or skipped.");
    }

    const from = args.from === undefined ? null : normalizeDate(args.from);
    const to = args.to === undefined ? null : normalizeDate(args.to);
    if ((args.from !== undefined && !from) || (args.to !== undefined && !to)) {
      throw new McpInvalidParamsError("get_tasks from/to must be in YYYY-MM-DD format.");
    }
    const query = normalizeOptionalString(args.query).slice(0, 100) || null;
    const limit = typeof args.limit === "number" && Number.isInteger(args.limit) ? args.limit : undefined;

    const tasks = await listTasksForUser(userId, { date, from, to, status, query, limit });

    return formatToolResult({
      filters: { date, from, to, status, query },
      count: tasks.length,
      tasks,
    });
  }

  if (name === "get_behavioural_activation_entries") {
    const date = args.date === undefined ? null : normalizeDate(args.date);
    const status =
      args.status === undefined ? null : normalizeActivationStatus(args.status);

    if (args.date !== undefined && !date) {
      throw new Error(
        "get_behavioural_activation_entries date must be in YYYY-MM-DD format.",
      );
    }

    if (args.status !== undefined && !status) {
      throw new Error(
        "get_behavioural_activation_entries status must be pending or completed.",
      );
    }

    const entries = await listBehaviouralActivationEntriesForUser(userId, {
      date,
      status,
    });

    return formatToolResult({
      filters: { date, status },
      count: entries.length,
      entries,
    });
  }

  if (name === "create_conversation_log") {
    const conversationDate = normalizeDate(args.conversationDate);
    const title = normalizeOptionalString(args.title);
    const insights = normalizeOptionalString(args.insights);
    const moodContext = args.moodContext === undefined ? null : normalizeMood(args.moodContext);

    if (!conversationDate || !title || !insights) {
      throw new Error(
        "create_conversation_log requires conversationDate, title, and insights.",
      );
    }

    if (args.moodContext !== undefined && args.moodContext !== null && moodContext === null) {
      throw new Error("create_conversation_log moodContext must be an integer from 1 to 10.");
    }

    const result = await createConversationLogViaApi(request, args);

    return formatToolResult({
      created: Boolean(result.created),
      conversation: result.conversation ?? null,
    });
  }

  if (name === "delete_conversation_log") {
    const id = typeof args.id === "number" && Number.isInteger(args.id) && args.id > 0 ? args.id : null;

    if (id === null) {
      throw new Error("delete_conversation_log requires a positive integer id.");
    }

    const deleted = await deleteConversationSummary(id, userId);

    if (!deleted) {
      throw new Error("Conversation log was not found or could not be deleted.");
    }

    return formatToolResult({
      deleted: true,
      id,
    });
  }

  if (name === "create_task") {
    const title = normalizeOptionalString(args.title);
    const scheduledDate = normalizeDate(args.scheduledDate);

    if (!title || !scheduledDate) {
      throw new Error("create_task requires title and scheduledDate in YYYY-MM-DD format.");
    }

    const input: NewTask = {
      title,
      priority: normalizePriority(args.priority),
      tags: normalizeStringArray(args.tags),
      note: normalizeOptionalString(args.note),
      scheduledDate,
      userId,
    };

    await createTask(input);

    return formatToolResult({
      created: true,
      task: input,
    });
  }

  if (name === "update_task_status") {
    const id = typeof args.id === "number" && Number.isInteger(args.id) && args.id > 0 ? args.id : null;
    const status = normalizeStatus(args.status);

    if (id === null || !status) {
      throw new Error("update_task_status requires a valid task id and status (todo, in_progress, done, skipped).");
    }

    const updated = await updateTaskStatus({ id, status, userId });
    if (!updated) {
      throw new Error("Task not found or failed to update status.");
    }

    return formatToolResult({ updated: true, id, status });
  }

  if (name === "update_task") {
    const id = typeof args.id === "number" && Number.isInteger(args.id) && args.id > 0 ? args.id : null;
    if (id === null) {
      throw new Error("update_task requires a valid task id.");
    }

    const updated = await updateTask({
      id,
      userId,
      title: args.title !== undefined ? normalizeOptionalString(args.title) : undefined,
      priority: args.priority !== undefined ? normalizePriority(args.priority) : undefined,
      status: args.status !== undefined ? (normalizeStatus(args.status) ?? undefined) : undefined,
      tags: args.tags !== undefined ? normalizeStringArray(args.tags) : undefined,
      note: args.note !== undefined ? normalizeOptionalString(args.note) : undefined,
      scheduledDate: args.scheduledDate !== undefined ? (normalizeDate(args.scheduledDate) ?? undefined) : undefined,
    });

    return formatToolResult({ updated: Boolean(updated), id });
  }

  if (name === "delete_task") {
    const id = typeof args.id === "number" && Number.isInteger(args.id) && args.id > 0 ? args.id : null;
    if (id === null) {
      throw new Error("delete_task requires a valid task id.");
    }

    const deleted = await deleteTask(id, userId);
    if (!deleted) {
      throw new Error("Task not found or could not be deleted.");
    }

    return formatToolResult({ deleted: true, id });
  }

  if (name === "roll_forward_tasks") {
    const fromDate = normalizeDate(args.fromDate);
    const toDate = normalizeDate(args.toDate);
    if (!fromDate || !toDate) {
      throw new Error("roll_forward_tasks requires valid fromDate and toDate in YYYY-MM-DD format.");
    }

    const movedCount = await moveOpenTasksToDate(userId, fromDate, toDate);
    return formatToolResult({ movedCount, fromDate, toDate });
  }

  if (name === "get_recurring_tasks") {
    const recurringTasks = await getRecurringTasksByUser(userId);
    return formatToolResult({ count: recurringTasks.length, recurringTasks });
  }

  if (name === "create_recurring_task") {
    const title = normalizeOptionalString(args.title);
    const startDate = normalizeDate(args.startDate);
    const daysOfWeek = Array.isArray(args.daysOfWeek) ? (args.daysOfWeek as string[]) : [];

    if (!title || !startDate || daysOfWeek.length === 0) {
      throw new Error("create_recurring_task requires title, startDate, and daysOfWeek.");
    }

    const input: NewRecurringTask = {
      userId,
      title,
      priority: normalizePriority(args.priority),
      tags: normalizeStringArray(args.tags),
      note: normalizeOptionalString(args.note),
      daysOfWeek,
      startDate,
      endDate: args.endDate ? normalizeDate(args.endDate) : null,
    };

    const id = await createRecurringTask(input);
    return formatToolResult({ created: true, id, task: input });
  }

  if (name === "apply_recurring_tasks") {
    const date = normalizeDate(args.date);
    if (!date) {
      throw new Error("apply_recurring_tasks requires a valid date in YYYY-MM-DD format.");
    }

    const count = await generateDailyTasksFromRecurring(userId, date);
    return formatToolResult({ appliedCount: count, date });
  }

  if (name === "search_journal") {
    const query = normalizeOptionalString(args.query);
    const k = Math.max(1, Math.min(Number(args.k ?? 6), 50));

    if (!query) {
      throw new Error("search_journal requires a query string.");
    }

    const [qEmb] = await embedTexts([query], "RETRIEVAL_QUERY");

    if (!qEmb || qEmb.length === 0) {
      throw new Error("Failed to generate embedding for search query.");
    }

    const embStr = `[${qEmb.join(",")}]`;

    const { rows } = await pool.query(
      `
        SELECT e.document_key, e.source_entity_id, e.chunk_index, e.chunk_text, e.metadata,
               e.embedding <=> $1::vector AS distance
        FROM embeddings e
        JOIN rag_documents d
          ON e.document_key = d.document_key
         AND e.user_id = d.user_id
        WHERE e.user_id = $2
          AND d.ingestion_status = 'indexed'
        ORDER BY distance ASC
        LIMIT $3
      `,
      [embStr, userId, k],
    );

    return formatToolResult({
      query,
      count: rows.length,
      results: rows.map((r: any) => ({
        documentKey: r.document_key,
        sourceEntityId: r.source_entity_id,
        distance: Number(r.distance),
        metadata: r.metadata,
        text: r.chunk_text,
      })),
    });
  }

  if (name === "create_attention_session") {
    const result = await saveAttentionSession(userId, args);
    if (!result.ok) {
      throw new McpInvalidParamsError(`create_attention_session: ${result.error}`);
    }
    return formatToolResult({ session: result.session, completedTask: result.completedTask });
  }

  if (name === "get_attention_sessions") {
    const from = args.from === undefined ? null : normalizeDate(args.from);
    const to = args.to === undefined ? null : normalizeDate(args.to);
    if ((args.from !== undefined && !from) || (args.to !== undefined && !to)) {
      throw new McpInvalidParamsError("get_attention_sessions from/to must be in YYYY-MM-DD format.");
    }
    const type = ATTENTION_SESSION_TYPES.find((value) => value === args.type) ?? null;
    const limit = typeof args.limit === "number" && Number.isInteger(args.limit) ? args.limit : 50;
    const sessions = await getAttentionSessions(userId, { from, to, type, limit });
    return formatToolResult({ count: sessions.length, sessions });
  }

  if (name === "get_attention_stats") {
    const stats = await getAttentionStats(userId, getCurrentColomboDate(), parseStatsRange(args.range));
    return formatToolResult({ stats });
  }

  if (name === "update_attention_session") {
    const id = typeof args.id === "number" && Number.isInteger(args.id) && args.id > 0 ? args.id : null;
    if (!id) throw new McpInvalidParamsError("update_attention_session requires a positive integer id.");
    const changes = { ...args };
    delete changes.id;
    const result = await editAttentionSession(userId, id, changes);
    if (!result.ok) throw new McpInvalidParamsError(`update_attention_session: ${result.error}`);
    return formatToolResult({ updated: true, session: result.session });
  }

  if (name === "delete_attention_session") {
    const id = typeof args.id === "number" && Number.isInteger(args.id) && args.id > 0 ? args.id : null;
    if (!id) throw new McpInvalidParamsError("delete_attention_session requires a positive integer id.");
    return formatToolResult({ deleted: await deleteAttentionSession(id, userId), id });
  }

  if (name === "get_attention_insights") {
    const today = getCurrentColomboDate();
    const range = parseDateRange(args.from ?? shiftColomboDate(args.to && typeof args.to === "string" ? args.to : today, -29), args.to, today);
    if (!range.ok) throw new McpInvalidParamsError(`get_attention_insights: ${range.error}`);
    const sessions = await getAttentionSessions(userId, { from: range.from, to: range.to, limit: 500 });
    return formatToolResult({ insights: computeAttentionInsights(sessions, range.from, range.to) });
  }

  if (name === "get_therapy_report") {
    const range = parseDateRange(args.from, args.to, getCurrentColomboDate());
    if (!range.ok) throw new McpInvalidParamsError(`get_therapy_report: ${range.error}`);
    const user = await getUserById(userId);
    const sections = parseSections(Array.isArray(args.sections) ? args.sections.join(",") : null);
    const report = await getTherapyReportData({ id: userId, name: user?.name ?? "" }, range.from, range.to, sections);
    return formatToolResult({ report, pdfPath: `/api/reports/therapy?from=${range.from}&to=${range.to}&sections=${sections.join(",")}` });
  }

  if (name === "update_recurring_task") {
    const id = typeof args.id === "number" && Number.isInteger(args.id) && args.id > 0 ? args.id : null;
    if (!id) throw new McpInvalidParamsError("update_recurring_task requires a positive integer id.");
    const current = (await getRecurringTasksByUser(userId)).find((routine) => routine.id === id);
    if (!current) throw new McpInvalidParamsError("That recurring task doesn't exist.");

    const days = Array.isArray(args.daysOfWeek)
      ? ["sun", "mon", "tue", "wed", "thu", "fri", "sat"].filter((day) => (args.daysOfWeek as unknown[]).includes(day))
      : current.days_of_week;
    const startDate = args.startDate === undefined ? current.start_date : normalizeDate(args.startDate);
    const endDate = args.endDate === undefined ? current.end_date : args.endDate === null ? null : normalizeDate(args.endDate);
    let remindAt: string | null | undefined;
    if (args.remindAt === null) remindAt = null;
    else if (args.remindAt !== undefined) {
      remindAt = parseClockTime(args.remindAt);
      if (!remindAt) throw new McpInvalidParamsError("remindAt must look like 07:30, or be null.");
    }

    if (days.length === 0) throw new McpInvalidParamsError("A routine needs at least one day of the week.");
    if (!startDate) throw new McpInvalidParamsError("startDate must be in YYYY-MM-DD format.");
    if (args.endDate !== undefined && args.endDate !== null && !endDate) throw new McpInvalidParamsError("endDate must be in YYYY-MM-DD format.");
    if (endDate && endDate < startDate) throw new McpInvalidParamsError("endDate can't be before startDate.");
    const title = args.title === undefined ? current.title : normalizeOptionalString(args.title);
    if (!title) throw new McpInvalidParamsError("title can't be empty.");

    const input: UpdateRecurringTask = {
      id,
      userId,
      title,
      priority: args.priority === undefined ? current.priority : normalizePriority(args.priority),
      tags: args.tags === undefined ? current.tags : normalizeStringArray(args.tags),
      note: args.note === undefined ? current.note : normalizeOptionalString(args.note),
      isActive: typeof args.isActive === "boolean" ? args.isActive : current.is_active,
      daysOfWeek: days,
      startDate,
      endDate,
      ...(remindAt === undefined ? {} : { remindAt }),
    };
    await updateRecurringTask(input);
    const routine = (await getRecurringTasksByUser(userId)).find((item) => item.id === id);
    return formatToolResult({ updated: true, routine });
  }

  if (name === "delete_recurring_task") {
    const id = typeof args.id === "number" && Number.isInteger(args.id) && args.id > 0 ? args.id : null;
    if (!id) throw new McpInvalidParamsError("delete_recurring_task requires a positive integer id.");
    return formatToolResult({ deleted: await deleteRecurringTask(id, userId), id });
  }

  if (name === "get_task_stats") {
    const days = typeof args.days === "number" && Number.isInteger(args.days) ? Math.min(90, Math.max(1, args.days)) : 14;
    const today = getCurrentColomboDate();
    const [daily, overdue, inboxCount, slipping] = await Promise.all([
      getTaskCompletionStats(userId, days),
      getOverdueOpenTasks(userId, today),
      getInboxOpenTaskCount(userId),
      getSlippingOpenTasks(userId, 2),
    ]);
    const totals = daily.reduce((acc, day) => ({ total: acc.total + day.total_tasks, done: acc.done + day.completed_tasks }), { total: 0, done: 0 });
    const streak = computeDayStreak(daily.map((day) => ({ date: day.date, total: day.total_tasks, done: day.completed_tasks })), today);
    return formatToolResult({
      days,
      completionRate: totals.total === 0 ? null : Math.round((totals.done / totals.total) * 100),
      tasksCounted: totals.total,
      tasksDone: totals.done,
      currentStreak: streak.current,
      bestStreak: streak.best,
      daily,
      overdueOpenTasks: overdue.map((task) => ({ id: task.id, title: task.title, scheduled_date: task.scheduled_date, priority: task.priority })),
      inboxCount,
      slippingTasks: slipping.map((task) => ({ id: task.id, title: task.title, scheduled_date: task.scheduled_date, rollover_count: task.rollover_count })),
    });
  }

  if (name === "get_session_notes") {
    const status = args.status === "discussed" || args.status === "all" ? args.status : "open";
    return formatToolResult({ notes: await getSessionNotes(userId, status) });
  }

  if (name === "add_session_note") {
    const content = normalizeSessionNoteContent(args.content);
    if (!content) throw new McpInvalidParamsError("add_session_note requires content.");
    const thoughtId =
      typeof args.thoughtId === "number" && Number.isInteger(args.thoughtId) && args.thoughtId > 0 ? args.thoughtId : null;
    const result = await createSessionNote({ userId, content, source: "claude", thoughtId });
    if (!result) throw new McpInvalidParamsError("add_session_note: thoughtId doesn't belong to this user.");
    return formatToolResult({ added: result.created, alreadyOnList: !result.created, note: result.note });
  }

  if (name === "update_session_note") {
    const id = typeof args.id === "number" && Number.isInteger(args.id) && args.id > 0 ? args.id : null;
    if (!id) throw new McpInvalidParamsError("update_session_note requires a positive integer id.");
    const changes: { content?: string; discussed?: boolean } = {};
    if (typeof args.content === "string") changes.content = args.content;
    if (typeof args.discussed === "boolean") changes.discussed = args.discussed;
    const note = await updateSessionNote(userId, id, changes);
    if (!note) throw new McpInvalidParamsError("That note doesn't exist, or the new text is empty.");
    return formatToolResult({ updated: true, note });
  }

  if (name === "get_worry_module") {
    return formatToolResult(await getWorryOverview(userId, getCurrentColomboDate()));
  }

  if (name === "log_postponed_worry") {
    const result = await logPostponedWorry(userId, args, getCurrentColomboDate());
    if (!result.ok) throw new McpInvalidParamsError(`log_postponed_worry: ${result.error}`);
    return formatToolResult({ logged: true, item: result.item, postponedThatDay: result.postponedThatDay, thinkingTime: result.thinkingTime });
  }

  if (name === "record_worry_experiment_day") {
    const result = await recordWorryExperimentDay(userId, args, getCurrentColomboDate());
    if (!result.ok) throw new McpInvalidParamsError(`record_worry_experiment_day: ${result.error}`);
    return formatToolResult({ saved: true, updatedExisting: result.updatedExisting, day: result.day });
  }

  if (name === "update_worry_module") {
    const result = await changeWorryModule(userId, args);
    if (!result.ok) throw new McpInvalidParamsError(`update_worry_module: ${result.error}`);
    const experiment: Record<string, unknown> = { ...result.module };
    delete experiment.evidence;
    delete experiment.experiment_days;
    return formatToolResult({ updated: true, module: experiment });
  }

  if (name === "add_worry_evidence") {
    const result = await addWorryEvidence(userId, args);
    if (!result.ok) throw new McpInvalidParamsError(`add_worry_evidence: ${result.error}`);
    return formatToolResult({ added: true, evidence: result.evidence });
  }

  if (name === "start_worry_module") {
    const result = await startWorryModule(userId, args);
    if (!result.ok) throw new McpInvalidParamsError(`start_worry_module: ${result.error}`);
    return formatToolResult({ started: true, module: result.module });
  }

  throw new Error(`Unknown tool: ${name}`);
}

async function isAuthorized(request: Request) {
  const currentUser = await getCurrentUser();
  if (currentUser) {
    return { ok: true as const, userId: currentUser.id };
  }

  const expectedApiKey = process.env.MCP_API_KEY;

  if (!expectedApiKey) {
    return { ok: false, reason: "MCP_API_KEY is not configured." };
  }

  const requestUrl = new URL(request.url);
  const providedApiKey =
    request.headers.get(MCP_API_KEY_HEADER) ??
    requestUrl.searchParams.get(MCP_API_KEY_QUERY_PARAM);

  if (!providedApiKey || providedApiKey !== expectedApiKey) {
    return {
      ok: false,
      reason: `Missing or invalid ${MCP_API_KEY_HEADER} header or ${MCP_API_KEY_QUERY_PARAM} query parameter.`,
    };
  }

  return { ok: true as const, userId: null };
}

export async function POST(request: Request) {
  const auth = await isAuthorized(request);

  if (!auth.ok) {
    return jsonRpcError(null, -32001, auth.reason, 401);
  }

  let body: JsonRpcRequest;

  try {
    body = (await request.json()) as JsonRpcRequest;
  } catch {
    return jsonRpcError(null, -32700, "Invalid JSON body.", 400);
  }

  if (body.jsonrpc !== MCP_JSON_RPC_VERSION || !body.method) {
    return jsonRpcError(body.id, -32600, "Invalid JSON-RPC request.", 400);
  }

  try {
    if (body.method === "initialize") {
      return jsonRpcResult(body.id, {
        protocolVersion: MCP_PROTOCOL_VERSION,
        capabilities: {
          tools: {},
        },
        serverInfo: {
          name: SERVER_NAME,
          version: SERVER_VERSION,
        },
      });
    }

    if (body.method === "notifications/initialized") {
      return new NextResponse(null, { status: 204 });
    }

    if (body.method === "tools/list") {
      return jsonRpcResult(body.id, {
        tools: TOOL_DEFINITIONS,
      });
    }

    if (body.method === "tools/call") {
      const name = typeof body.params?.name === "string" ? body.params.name : "";
      const args =
        body.params?.arguments && typeof body.params.arguments === "object"
          ? (body.params.arguments as JsonObject)
          : {};

      if (!name) {
        return jsonRpcError(body.id, -32602, "Tool name is required.", 400);
      }

      const user = auth.userId ? { id: auth.userId } : await requireMcpUser();
      const result = await handleToolCall(name, args, user.id, request);

      return jsonRpcResult(body.id, result);
    }

    return jsonRpcError(body.id, -32601, `Method not found: ${body.method}`, 404);
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Unexpected MCP server error.";

    if (error instanceof McpInvalidParamsError) {
      return jsonRpcError(body.id, -32602, message, 400);
    }

    return jsonRpcError(body.id, -32000, message, 500);
  }
}

export async function GET(request: Request) {
  const auth = await isAuthorized(request);

  if (!auth.ok) {
    return NextResponse.json({ error: auth.reason }, { status: 401 });
  }

  return NextResponse.json({
    name: SERVER_NAME,
    version: SERVER_VERSION,
    protocolVersion: MCP_PROTOCOL_VERSION,
    endpoint: new URL("/api/mcp", request.url).toString(),
    auth: {
      header: MCP_API_KEY_HEADER,
      queryParam: MCP_API_KEY_QUERY_PARAM,
    },
    tools: TOOL_DEFINITIONS,
    env: ["MCP_API_KEY", "MCP_USER_ID", "DATABASE_URL"],
  });
}
