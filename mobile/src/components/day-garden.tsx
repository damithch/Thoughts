import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Circle, Ellipse, Path, Rect } from "react-native-svg";

import { formatDayLabel, formatLongDate, formatTime } from "@/lib/dates";
import { colors, fonts } from "@/lib/theme";
import type { StatsResponse, TodayResponse } from "@/lib/types";
import { useApi } from "@/lib/use-api";

// The Day Garden: the day drawn as a small garden.
// - Each finished task grows a plant; each open task is a seed.
// - Each journal entry on the day grows a flower.
// - The day's anchor note grows a tree.
// - The sun climbs as tasks get done; a low mood greys the sky.

const FLOWER_COLORS = ["#F2786B", "#9B7BD8", "#F29E4C", "#E86FA0"];
const PLANT_HEIGHTS = [70, 84, 62, 90, 74, 66, 80, 72, 86, 68];
const MAX_BED = 10;
const SCENE_HEIGHT = 250;

type BedItem =
  | { kind: "tree"; key: string }
  | { kind: "plant"; key: string; height: number }
  | { kind: "seed"; key: string }
  | { kind: "flower"; key: string; color: string };

function latestMood(data: TodayResponse) {
  const readings = [
    ...data.checkIns.map((item) => ({ mood: item.mood, at: item.created_at })),
    ...data.thoughts.map((item) => ({ mood: item.mood, at: item.created_at })),
  ].sort((a, b) => b.at.localeCompare(a.at));

  return readings[0]?.mood ?? null;
}

function buildBed(data: TodayResponse): BedItem[] {
  const tasks = data.tasks.filter((task) => task.status !== "skipped");
  const flowers: BedItem[] = data.thoughts.slice(0, 4).map((thought, index) => ({
    kind: "flower",
    key: `f${thought.id}`,
    color: FLOWER_COLORS[index % FLOWER_COLORS.length],
  }));
  const growth: BedItem[] = tasks.map((task, index) =>
    task.status === "done"
      ? { kind: "plant", key: `t${task.id}`, height: PLANT_HEIGHTS[index % PLANT_HEIGHTS.length] }
      : { kind: "seed", key: `t${task.id}` },
  );
  // Grown plants first so a full bed still shows the progress.
  growth.sort((a, b) => (a.kind === b.kind ? 0 : a.kind === "plant" ? -1 : 1));

  const bed: BedItem[] = data.anchorNote ? [{ kind: "tree", key: "anchor" }] : [];
  const room = MAX_BED - bed.length - flowers.length;
  const shown = growth.slice(0, Math.max(room, 0));
  const step = flowers.length > 0 ? Math.max(1, Math.floor(shown.length / (flowers.length + 1))) : 0;

  shown.forEach((item, index) => {
    bed.push(item);
    if (step && (index + 1) % step === 0 && flowers.length > 0) bed.push(flowers.shift() as BedItem);
  });
  bed.push(...flowers);

  return bed;
}

function Plant({ height }: { height: number }) {
  return (
    <Svg width={30} height={height} viewBox="0 0 30 90" preserveAspectRatio="xMidYMax meet">
      <Path d="M15 90V22" stroke="#2F7A4A" strokeWidth={3} strokeLinecap="round" />
      <Ellipse cx={8} cy={52} rx={8} ry={4.5} fill={colors.leaf} transform="rotate(-30 8 52)" />
      <Ellipse cx={22} cy={40} rx={8} ry={4.5} fill={colors.leaf} transform="rotate(30 22 40)" />
      <Ellipse cx={9} cy={28} rx={7} ry={4} fill={colors.sprout} transform="rotate(-30 9 28)" />
      <Circle cx={15} cy={18} r={5} fill={colors.sprout} />
    </Svg>
  );
}

function Seed() {
  return (
    <Svg width={22} height={22} viewBox="0 0 22 22">
      <Path d="M11 22v-9" stroke={colors.seed} strokeWidth={2} strokeLinecap="round" />
      <Ellipse cx={7} cy={12} rx={4} ry={2.4} fill={colors.seed} />
      <Ellipse cx={15} cy={11} rx={4} ry={2.4} fill={colors.seed} />
    </Svg>
  );
}

function Flower({ color }: { color: string }) {
  const petals = [
    [14, 8],
    [6, 16],
    [22, 16],
    [9, 25],
    [19, 25],
  ];

  return (
    <Svg width={28} height={64} viewBox="0 0 28 64">
      <Path d="M14 64V20" stroke="#2F7A4A" strokeWidth={2.5} />
      {petals.map(([x, y]) => (
        <Circle key={`${x}-${y}`} cx={x} cy={y} r={6} fill={color} />
      ))}
      <Circle cx={14} cy={17} r={5} fill={colors.sun} />
    </Svg>
  );
}

function Tree() {
  return (
    <Svg width={44} height={110} viewBox="0 0 44 110">
      <Rect x={19} y={60} width={6} height={50} rx={3} fill="#5B3B26" />
      <Circle cx={22} cy={40} r={22} fill="#2F7A4A" />
      <Circle cx={12} cy={52} r={12} fill={colors.leaf} />
      <Circle cx={32} cy={52} r={12} fill={colors.leaf} />
    </Svg>
  );
}

export function DayGarden({
  data,
  onPrevious,
  onNext,
  onToday,
}: {
  data: TodayResponse;
  onPrevious: () => void;
  onNext: () => void;
  onToday: () => void;
}) {
  const insets = useSafeAreaInsets();
  const counted = data.tasks.filter((task) => task.status !== "skipped");
  const grown = counted.filter((task) => task.status === "done").length;
  const progress = counted.length === 0 ? 0 : grown / counted.length;
  const mood = latestMood(data);
  const gloomy = mood !== null && mood <= 3;
  const bed = buildBed(data);
  const flowers = data.thoughts.length;

  const summary =
    counted.length === 0 ? "No seeds planted yet" : `${grown} of ${counted.length} grown`;
  const flowerLine =
    flowers === 0
      ? "No flowers yet. A journal entry grows one."
      : `${flowers} ${flowers === 1 ? "flower" : "flowers"} from your journal`;

  return (
    <View
      style={[styles.scene, { paddingTop: insets.top + 6, backgroundColor: gloomy ? "#CBD5DB" : colors.sky }]}
      accessibilityLabel={`${summary}. ${flowerLine}.`}
    >
      <View style={[styles.sun, { top: insets.top + 120 - progress * 80, opacity: gloomy ? 0.45 : 1 }]} />
      <View style={[styles.cloud, { left: 26, top: insets.top + 104, width: 72 }]} />
      <View style={[styles.cloud, { left: 60, top: insets.top + 92, width: 44, height: 26 }]} />
      {gloomy ? <View style={[styles.cloud, { right: 70, top: insets.top + 70, width: 90, backgroundColor: "#E9EEF1" }]} /> : null}

      <View style={styles.nav}>
        <Pressable onPress={onPrevious} hitSlop={10} style={styles.navButton} accessibilityLabel="Previous day">
          <Ionicons name="chevron-back" size={24} color={colors.ink} />
        </Pressable>
        <Pressable onPress={onToday} style={styles.navCenter} accessibilityHint="Jumps back to today">
          <Text style={styles.longDate}>{formatLongDate(data.date)}</Text>
          <Text style={styles.dayLabel}>{formatDayLabel(data.date, data.today)}</Text>
        </Pressable>
        <Pressable onPress={onNext} hitSlop={10} style={styles.navButton} accessibilityLabel="Next day">
          <Ionicons name="chevron-forward" size={24} color={colors.ink} />
        </Pressable>
      </View>

      <View style={styles.meta}>
        <Text style={styles.big}>
          {counted.length === 0 ? "0" : grown}
          <Text style={styles.bigSub}>{counted.length === 0 ? " seeds today" : ` of ${counted.length} grown`}</Text>
        </Text>
        <Text style={styles.flowerLine} numberOfLines={1}>
          {flowerLine}
        </Text>
      </View>

      <View style={styles.groundTop} />
      <View style={styles.groundBottom} />
      <View style={styles.bed} pointerEvents="none">
        {bed.map((item) => (
          <View key={item.key} style={styles.bedSlot}>
            {item.kind === "tree" ? <Tree /> : null}
            {item.kind === "plant" ? <Plant height={item.height} /> : null}
            {item.kind === "seed" ? <Seed /> : null}
            {item.kind === "flower" ? <Flower color={item.color} /> : null}
          </View>
        ))}
      </View>
    </View>
  );
}

const DAY_LETTERS = ["S", "M", "T", "W", "T", "F", "S"];

// The last seven days as little beds: bare soil for a day with nothing grown.
export function WeekStrip({ date }: { date: string }) {
  const { data } = useApi<StatsResponse>("/v1/stats");

  if (!data) return null;

  return (
    <View style={styles.week} accessibilityLabel="This week">
      {data.week.days.map((day) => {
        const sprouts = Math.min(day.done, 8);
        const selected = day.date === date;

        return (
          <View key={day.date} style={styles.weekDay}>
            <View
              style={[
                styles.weekBed,
                { backgroundColor: day.done === 0 ? colors.bareSoil : colors.grownSoil },
                selected && styles.weekSelected,
              ]}
              accessibilityLabel={`${day.date}: ${day.done} of ${day.total} done`}
            >
              {Array.from({ length: sprouts }, (_, index) => (
                <View key={index} style={[styles.sprout, { height: 8 + ((index * 7) % 12) }]} />
              ))}
            </View>
            <Text style={[styles.weekLetter, selected && { color: colors.ink, fontWeight: "700" }]}>
              {DAY_LETTERS[new Date(`${day.date}T00:00:00`).getDay()]}
            </Text>
          </View>
        );
      })}
    </View>
  );
}

// Three quick tools under the garden.
export function GardenTiles({ data }: { data: TodayResponse }) {
  const lastCheckIn = data.checkIns[data.checkIns.length - 1];
  const parked = data.worry.postponed_items.length;
  const tiles = [
    {
      icon: "happy-outline" as const,
      title: "Check in",
      sub: lastCheckIn ? `Mood ${lastCheckIn.mood} at ${formatTime(lastCheckIn.created_at)}` : "How are you?",
      onPress: () => router.push({ pathname: "/check-in", params: { date: data.date } }),
    },
    { icon: "leaf-outline" as const, title: "Breathe", sub: "A few calm minutes", onPress: () => router.push("/breathe") },
    {
      icon: "cloud-outline" as const,
      title: "Worry time",
      sub: parked > 0 ? `${parked} parked` : "Park a worry",
      onPress: () => router.push("/worry"),
    },
  ];

  return (
    <View style={styles.tiles}>
      {tiles.map((tile) => (
        <Pressable
          key={tile.title}
          onPress={tile.onPress}
          style={({ pressed }) => [styles.tile, pressed && { opacity: 0.8 }]}
          accessibilityRole="button"
        >
          <Ionicons name={tile.icon} size={22} color={colors.accent} />
          <Text style={styles.tileTitle} numberOfLines={1}>
            {tile.title}
          </Text>
          <Text style={styles.tileSub} numberOfLines={2}>
            {tile.sub}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  scene: {
    marginHorizontal: -16,
    marginTop: -16,
    minHeight: SCENE_HEIGHT,
    overflow: "hidden",
    paddingBottom: 160,
  },
  sun: {
    position: "absolute",
    right: 40,
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: colors.sun,
    borderWidth: 10,
    borderColor: "rgba(247, 197, 72, 0.35)",
  },
  cloud: { position: "absolute", height: 22, borderRadius: 20, backgroundColor: "#FFFFFF", opacity: 0.85 },
  nav: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 8 },
  navButton: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  navCenter: { alignItems: "center", flex: 1 },
  longDate: { fontSize: 13, color: "#33463A" },
  dayLabel: { fontFamily: fonts.display, fontSize: 24, color: colors.ink },
  meta: { paddingHorizontal: 20, paddingTop: 8 },
  big: { fontFamily: fonts.display, fontSize: 38, color: colors.ink },
  bigSub: { fontSize: 18, color: "#33463A" },
  flowerLine: { fontSize: 13, color: "#33463A", marginTop: 4 },
  groundTop: {
    position: "absolute",
    left: -20,
    right: -20,
    bottom: 0,
    height: 66,
    backgroundColor: colors.soil,
    borderTopLeftRadius: 200,
    borderTopRightRadius: 200,
  },
  groundBottom: { position: "absolute", left: 0, right: 0, bottom: 0, height: 30, backgroundColor: colors.soilDeep },
  bed: {
    position: "absolute",
    left: 8,
    right: 8,
    bottom: 42,
    height: 120,
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-evenly",
  },
  bedSlot: { alignItems: "center", justifyContent: "flex-end" },
  week: { flexDirection: "row", gap: 6 },
  weekDay: { flex: 1, alignItems: "center", gap: 4 },
  weekBed: {
    width: "100%",
    height: 30,
    borderRadius: 9,
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "center",
    gap: 2,
    paddingBottom: 5,
    overflow: "hidden",
  },
  weekSelected: { borderWidth: 2, borderColor: colors.action },
  sprout: { width: 3, borderRadius: 2, backgroundColor: colors.leaf },
  weekLetter: { fontSize: 11, color: colors.inkSoft },
  tiles: { flexDirection: "row", gap: 10 },
  tile: {
    flex: 1,
    backgroundColor: colors.card,
    borderRadius: 18,
    padding: 12,
    gap: 4,
    minHeight: 92,
    borderWidth: 1,
    borderColor: colors.border,
  },
  tileTitle: { fontSize: 13, fontWeight: "600", color: colors.ink },
  tileSub: { fontSize: 11, color: colors.inkSoft },
});
