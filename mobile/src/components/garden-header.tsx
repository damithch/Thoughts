import Ionicons from "@expo/vector-icons/Ionicons";
import type { ReactNode } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Circle, Ellipse, G, Path, Rect } from "react-native-svg";

import { colors, fonts } from "@/lib/theme";

// A small garden strip under the title of every inner screen, with a scene that fits the screen.
type Scene =
  | "worry"
  | "activation"
  | "attention"
  | "insights"
  | "session"
  | "conversations"
  | "support"
  | "settings"
  | "breathe"
  | "tasks"
  | "voice"
  | "day"
  | "garden";

const SCENE_BY_ROUTE: Record<string, Scene> = {
  worry: "worry",
  "activation/index": "activation",
  "activation/[id]": "activation",
  "attention/index": "attention",
  "attention/meditate": "attention",
  "attention/[id]": "attention",
  "attention/settings": "attention",
  insights: "insights",
  ask: "insights",
  anchors: "insights",
  session: "session",
  conversations: "conversations",
  agent: "conversations",
  "support/index": "support",
  "support/plan": "support",
  settings: "settings",
  reminders: "settings",
  export: "settings",
  breathe: "breathe",
  "task/[id]": "tasks",
  "routine/[id]": "tasks",
  voice: "voice",
  "check-in": "day",
};

const SKY: Record<Scene, string> = {
  worry: "#CBD7DF",
  activation: "#FCE8C8",
  attention: "#E2E1F2",
  insights: colors.sky,
  session: "#F7DCC8",
  conversations: colors.sky,
  support: "#1E3442",
  settings: colors.sky,
  breathe: "#E3F0E4",
  tasks: colors.sky,
  voice: "#E3EEF6",
  day: "#F9D9B8",
  garden: colors.sky,
};

function Stem({ x, top, base = 46 }: { x: number; top: number; base?: number }) {
  return (
    <G>
      <Path d={`M${x} ${base}V${top}`} stroke={colors.accent} strokeWidth={2.2} strokeLinecap="round" />
      <Ellipse cx={x - 5} cy={top + 9} rx={6} ry={3.2} fill={colors.leaf} transform={`rotate(-30 ${x - 5} ${top + 9})`} />
      <Ellipse cx={x + 5} cy={top + 5} rx={6} ry={3.2} fill={colors.leaf} transform={`rotate(30 ${x + 5} ${top + 5})`} />
    </G>
  );
}

function Bloom({ x, y, color }: { x: number; y: number; color: string }) {
  return (
    <G>
      {[
        [0, -4],
        [-4, 0],
        [4, 0],
        [-2.5, 4],
        [2.5, 4],
      ].map(([dx, dy]) => (
        <Circle key={`${dx}${dy}`} cx={x + dx} cy={y + dy} r={3.6} fill={color} />
      ))}
      <Circle cx={x} cy={y} r={2.8} fill={colors.sun} />
    </G>
  );
}

function Flower({ x, top, color }: { x: number; top: number; color: string }) {
  return (
    <G>
      <Stem x={x} top={top} />
      <Bloom x={x} y={top - 3} color={color} />
    </G>
  );
}

function sceneArt(scene: Scene): ReactNode {
  switch (scene) {
    case "worry":
      return (
        <G>
          {[30, 70, 112, 150, 196, 236, 276, 318].map((x, index) => (
            <Path key={x} d={`M${x} ${6 + (index % 3) * 7}l-2 6`} stroke="#7FA3BA" strokeWidth={2} strokeLinecap="round" />
          ))}
          <Stem x={60} top={26} />
          <Path d="M44 22a16 10 0 0 1 32 0z" fill={colors.coral} />
          <Stem x={170} top={30} />
          <Stem x={260} top={24} />
          <Path d="M244 20a16 10 0 0 1 32 0z" fill="#9B7BD8" />
          <Ellipse cx={120} cy={45} rx={18} ry={2.5} fill="#9DB7C7" />
          <Ellipse cx={320} cy={45} rx={14} ry={2.5} fill="#9DB7C7" />
        </G>
      );
    case "activation":
      return (
        <G>
          <Path d="M30 46v-5M48 46v-10M66 46v-16" stroke={colors.accent} strokeWidth={2.2} strokeLinecap="round" />
          <Ellipse cx={64} cy={30} rx={5} ry={3} fill={colors.sprout} />
          <Rect x={110} y={24} width={30} height={22} rx={5} fill="#9DB7C7" />
          <Path d="M140 30l20-9" stroke="#9DB7C7" strokeWidth={4.5} strokeLinecap="round" />
          <Path d="M164 20l3 7M170 18l4 6" stroke="#6FA8C9" strokeWidth={2} strokeLinecap="round" />
          <Flower x={210} top={22} color={colors.coral} />
          <Flower x={262} top={14} color={colors.sun} />
          <Flower x={316} top={24} color="#9B7BD8" />
        </G>
      );
    case "attention":
      return (
        <G>
          <Ellipse cx={180} cy={40} rx={110} ry={9} fill="#9CC4D6" />
          <Ellipse cx={140} cy={39} rx={11} ry={3.5} fill={colors.leaf} />
          <Ellipse cx={215} cy={42} rx={12} ry={3.5} fill={colors.leaf} />
          <Path d="M176 39c0-7 4-11 4-11s4 4 4 11z" fill="#F4A6B8" />
          <Path d="M60 16h26" stroke="#3F6E86" strokeWidth={2.5} strokeLinecap="round" />
          <Ellipse cx={69} cy={11} rx={8} ry={3.5} fill="#BFD9E5" />
          <Ellipse cx={80} cy={11} rx={8} ry={3.5} fill="#BFD9E5" />
          <Stem x={24} top={24} />
          <Stem x={336} top={26} />
        </G>
      );
    case "insights":
      return (
        <G>
          <Rect x={57} y={24} width={5} height={22} rx={2.5} fill="#5B3B26" />
          <Circle cx={60} cy={18} r={15} fill={colors.accent} />
          <Circle cx={55} cy={15} r={3} fill={colors.coral} />
          <Circle cx={66} cy={21} r={3} fill={colors.sun} />
          <Path d="M150 44l16-5 16 5v-12l-16-5-16 5z" fill="#FFFFFF" stroke="#C9B79A" strokeWidth={1.5} />
          <Rect x={257} y={26} width={5} height={20} rx={2.5} fill="#5B3B26" />
          <Circle cx={260} cy={20} r={13} fill={colors.leaf} />
          <Circle cx={256} cy={18} r={3} fill="#F29E4C" />
          <Flower x={320} top={26} color={colors.coral} />
        </G>
      );
    case "session":
      return (
        <G>
          <Ellipse cx={40} cy={44} rx={9} ry={2.5} fill="#C9B79A" />
          <Ellipse cx={66} cy={42} rx={8} ry={2.5} fill="#C9B79A" />
          <Rect x={130} y={30} width={56} height={5} rx={2} fill="#8A5A3B" />
          <Rect x={130} y={21} width={56} height={4} rx={2} fill="#8A5A3B" />
          <Path d="M136 35v11M180 35v11" stroke={colors.soilDeep} strokeWidth={3.5} />
          <Path d="M232 46V14" stroke="#3F4C44" strokeWidth={2.5} />
          <Rect x={226} y={6} width={12} height={11} rx={3} fill={colors.sun} stroke="#3F4C44" strokeWidth={1.8} />
          <Flower x={290} top={22} color="#9B7BD8" />
          <Flower x={330} top={26} color={colors.coral} />
        </G>
      );
    case "conversations":
      return (
        <G>
          {[40, 84, 128, 172].map((x) => (
            <Rect key={x} x={x} y={20} width={7} height={26} rx={2} fill="#C9A27A" />
          ))}
          <Rect x={36} y={27} width={146} height={4} rx={2} fill="#C9A27A" />
          <Rect x={36} y={37} width={146} height={4} rx={2} fill="#C9A27A" />
          <Ellipse cx={100} cy={20} rx={8} ry={6} fill={colors.coral} />
          <Circle cx={105} cy={15} r={4.5} fill={colors.coral} />
          <Ellipse cx={146} cy={20} rx={8} ry={6} fill="#6FA8C9" />
          <Circle cx={141} cy={15} r={4.5} fill="#6FA8C9" />
          <Flower x={250} top={22} color={colors.sun} />
          <Stem x={306} top={28} />
        </G>
      );
    case "support":
      return (
        <G>
          {[
            [30, 8],
            [96, 16],
            [150, 6],
            [214, 14],
            [300, 8],
          ].map(([x, y]) => (
            <Circle key={x} cx={x} cy={y} r={1.3} fill="#FFF3B0" />
          ))}
          <Flower x={60} top={24} color="#FFF3B0" />
          <Flower x={130} top={28} color="#F7E3FF" />
          <Flower x={200} top={20} color="#FFF3B0" />
          <Flower x={270} top={26} color="#CFE9FF" />
          <Flower x={334} top={22} color="#FFF3B0" />
        </G>
      );
    case "settings":
      return (
        <G>
          <Rect x={40} y={22} width={46} height={24} fill="#C9A27A" />
          <Path d="M34 24l29-16 29 16z" fill="#8A5A3B" />
          <Rect x={56} y={32} width={13} height={14} fill="#8A5A3B" />
          <Path d="M128 46V16" stroke="#8A5A3B" strokeWidth={2.5} />
          <Rect x={121} y={14} width={14} height={7} fill="#9AA39C" />
          <Rect x={160} y={36} width={28} height={10} rx={3} fill={colors.coral} />
          <Flower x={250} top={22} color={colors.sun} />
          <Stem x={316} top={28} />
        </G>
      );
    case "breathe":
      return (
        <G>
          <Path d="M40 16c14-8 26 6 40-2M100 26c14-8 26 6 40-2M210 14c14-8 26 6 40-2" stroke="#9FC9AE" strokeWidth={2} fill="none" strokeLinecap="round" />
          <Ellipse cx={174} cy={14} rx={5} ry={2.6} fill={colors.sprout} transform="rotate(-25 174 14)" />
          <Ellipse cx={288} cy={22} rx={5} ry={2.6} fill={colors.leaf} transform="rotate(20 288 22)" />
          <Stem x={30} top={28} />
          <Flower x={150} top={26} color={colors.coral} />
          <Stem x={250} top={24} />
          <Flower x={330} top={26} color={colors.sun} />
        </G>
      );
    case "tasks":
      return (
        <G>
          <Stem x={30} top={26} />
          <Stem x={66} top={22} />
          <Stem x={102} top={30} />
          <Rect x={136} y={28} width={13} height={9} rx={2} fill="#FFFFFF" stroke="#C9B79A" />
          <Path d="M142.5 37v9" stroke="#C9A27A" strokeWidth={2} />
          <Flower x={196} top={20} color={colors.coral} />
          <Rect x={236} y={28} width={13} height={9} rx={2} fill="#FFFFFF" stroke="#C9B79A" />
          <Path d="M242.5 37v9" stroke="#C9A27A" strokeWidth={2} />
          <Flower x={300} top={22} color="#9B7BD8" />
        </G>
      );
    case "voice":
      return (
        <G>
          <Flower x={40} top={22} color={colors.coral} />
          <Path d="M110 30v16" stroke="#5B3B26" strokeWidth={2.5} />
          <Ellipse cx={110} cy={24} rx={9} ry={7} fill="#F29E4C" />
          <Circle cx={116} cy={18} r={5} fill="#F29E4C" />
          <Path d="M128 12c4-4 8 0 4 4M140 6c4-4 8 0 4 4" fill="none" stroke={colors.coral} strokeWidth={2} strokeLinecap="round" />
          <Flower x={210} top={24} color="#9B7BD8" />
          <Flower x={270} top={18} color={colors.sun} />
          <Flower x={330} top={26} color={colors.coral} />
        </G>
      );
    case "day":
      return (
        <G>
          {[50, 130, 210, 290].map((x, index) => (
            <G key={x}>
              <Stem x={x} top={18 + (index % 2) * 6} />
              <Circle cx={x} cy={14 + (index % 2) * 6} r={8} fill={colors.sun} />
              <Circle cx={x} cy={14 + (index % 2) * 6} r={4} fill={colors.soil} />
            </G>
          ))}
        </G>
      );
    default:
      return (
        <G>
          <Flower x={40} top={22} color={colors.coral} />
          <Stem x={100} top={28} />
          <Flower x={160} top={18} color={colors.sun} />
          <Stem x={220} top={26} />
          <Flower x={280} top={22} color="#9B7BD8" />
          <Stem x={336} top={28} />
        </G>
      );
  }
}

type HeaderProps = {
  navigation: { goBack: () => void; canGoBack: () => boolean };
  route: { name: string };
  options: { title?: string; headerRight?: (props: { tintColor?: string; canGoBack: boolean }) => ReactNode };
};

export function GardenHeader({ navigation, route, options }: HeaderProps) {
  const insets = useSafeAreaInsets();
  const scene = SCENE_BY_ROUTE[route.name] ?? "garden";
  const night = scene === "support";
  const ink = night ? "#F2FBF4" : colors.ink;

  return (
    <View style={[styles.wrap, { backgroundColor: SKY[scene], paddingTop: insets.top + 6 }]}>
      <View style={styles.row}>
        {navigation.canGoBack() ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Back"
            onPress={() => navigation.goBack()}
            hitSlop={10}
            style={({ pressed }) => [styles.back, pressed && { opacity: 0.7 }]}
          >
            <Ionicons name="chevron-back" size={20} color={colors.action} />
          </Pressable>
        ) : null}
        <Text numberOfLines={1} style={[styles.title, { color: ink }]}>
          {options.title ?? ""}
        </Text>
        {options.headerRight ? options.headerRight({ tintColor: colors.action, canGoBack: navigation.canGoBack() }) : null}
      </View>
      <View style={styles.strip}>
        <View
          style={[
            styles.sun,
            night
              ? { backgroundColor: "transparent", borderRightWidth: 7, borderColor: "#FFF3B0" }
              : { backgroundColor: scene === "day" || scene === "session" ? "#F29E4C" : colors.sun },
          ]}
        />
        <Svg width="100%" height={48} viewBox="0 0 360 48" preserveAspectRatio="xMidYMax slice">
          {sceneArt(scene)}
        </Svg>
        <View style={[styles.soil, night && { backgroundColor: "#3C2A1E" }]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    borderBottomLeftRadius: 22,
    borderBottomRightRadius: 22,
    overflow: "hidden",
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 16,
    paddingBottom: 2,
    minHeight: 40,
  },
  back: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: "rgba(255,255,255,0.85)",
    alignItems: "center",
    justifyContent: "center",
  },
  title: {
    flex: 1,
    fontFamily: fonts.display,
    fontSize: 20,
    fontWeight: "600",
  },
  strip: {
    height: 56,
    justifyContent: "flex-end",
  },
  sun: {
    position: "absolute",
    right: 22,
    top: 2,
    width: 22,
    height: 22,
    borderRadius: 11,
  },
  soil: {
    height: 10,
    backgroundColor: colors.soil,
  },
});
