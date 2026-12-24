import Constants from "expo-constants";
import { router } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import type { ComponentProps } from "react";
import { Alert, Linking, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { Button, Card, Eyebrow, NavRow } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { cancelAllReminders, unregisterPush } from "@/lib/notifications";
import { colors, fonts } from "@/lib/theme";

// Tools as tiles, two to a row (garden design).
function Tile({
  icon,
  title,
  subtitle,
  href,
}: {
  icon: ComponentProps<typeof Ionicons>["name"];
  title: string;
  subtitle: string;
  href: string;
}) {
  return (
    <Pressable
      onPress={() => router.push(href as never)}
      style={({ pressed }) => [styles.tile, pressed && { opacity: 0.8 }]}
      accessibilityRole="button"
      accessibilityLabel={title}
    >
      <Ionicons name={icon} size={24} color={colors.accent} />
      <Text style={styles.tileTitle} numberOfLines={2}>
        {title}
      </Text>
      <Text style={styles.tileSub} numberOfLines={3}>
        {subtitle}
      </Text>
    </Pressable>
  );
}

export default function MoreScreen() {
  const { user, serverUrl, signOut, request } = useAuth();

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <Eyebrow>Reflect & grow</Eyebrow>

      <View style={styles.tiles}>
        <Tile icon="library-outline" title="Insight library" subtitle="Books, articles and ideas you're applying" href="/insights" />
        <Tile icon="search-outline" title="Ask your journal" subtitle="AI answers from your own entries" href="/ask" />
        <Tile icon="chatbubbles-outline" title="Conversation logs" subtitle="Summaries pushed from Claude" href="/conversations" />
        <Tile icon="boat-outline" title="Anchor notes" subtitle="What stayed true, day by day" href="/anchors" />
      </View>

      <Eyebrow>Wellbeing tools</Eyebrow>

      <View style={styles.tiles}>
        <Tile icon="heart-outline" title="Support & breathing" subtitle="Your plan for hard moments, and guided breathing" href="/support" />
        <Tile icon="clipboard-outline" title="For my next session" subtitle="Things to bring up with your therapist" href="/session" />
        <Tile icon="cloud-outline" title="Worry postponement" subtitle="Test a worry belief over a week" href="/worry" />
        <Tile icon="eye-outline" title="Attention training" subtitle="Everyday task focusing and short meditations" href="/attention" />
        <Tile icon="walk-outline" title="Behavioural activation" subtitle="Rate activities before and after" href="/activation" />
      </View>

      <Eyebrow>Data</Eyebrow>
      <View style={styles.group}>
        <NavRow icon="notifications-outline" title="Reminders" subtitle="Evening close, thinking time, habits, quiet hours" onPress={() => router.push("/reminders")} />
        <NavRow icon="share-outline" title="Export reports" subtitle="Daily and monthly JSON or CSV" onPress={() => router.push("/export")} />
        <NavRow icon="settings-outline" title="Settings" subtitle="AI model and assistant options" onPress={() => router.push("/settings")} />
      </View>

      <Card>
        <Eyebrow>Signed in as</Eyebrow>
        <Text style={styles.name}>{user?.name}</Text>
        <Text style={styles.detail}>{user?.email}</Text>
        <Button title="Open web app" variant="secondary" onPress={() => Linking.openURL(`${serverUrl}/dashboard`)} />
        <Button
          title="Sign out"
          variant="danger"
          onPress={() =>
            Alert.alert("Sign out?", "You'll need your password to sign in again.", [
              { text: "Cancel", style: "cancel" },
              {
              text: "Sign out",
              style: "destructive",
              // Stop server alerts reaching this phone before the token is forgotten.
              onPress: async () => {
                await unregisterPush(request);
                await cancelAllReminders();
                await signOut();
              },
            },
            ])
          }
        />
      </Card>

      <Text style={styles.version}>
        Thoughts {Constants.expoConfig?.version} · {serverUrl.replace(/^https?:\/\//, "")}
      </Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, gap: 12, paddingBottom: 40 },
  group: { gap: 8, marginBottom: 8 },
  tiles: { flexDirection: "row", flexWrap: "wrap", gap: 10, marginBottom: 8 },
  tile: {
    width: "48%",
    flexGrow: 1,
    backgroundColor: colors.card,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    gap: 6,
    minHeight: 118,
  },
  tileTitle: { fontSize: 15, fontWeight: "600", color: colors.ink },
  tileSub: { fontSize: 12, lineHeight: 17, color: colors.inkSoft },
  name: { fontFamily: fonts.display, fontSize: 26, color: colors.ink },
  detail: { fontSize: 14, lineHeight: 21, color: colors.inkSoft },
  version: { textAlign: "center", fontSize: 12, color: colors.inkFaint },
});
