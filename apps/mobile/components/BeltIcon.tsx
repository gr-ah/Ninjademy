import { View } from "react-native";

// Small colored belt-strip + knot icon, matching the web BeltUpModal's inline
// belt graphic (apps/web/components/kid/belt-up-modal.tsx) — reused here for
// any belt color, including White (which that modal never renders for, since
// you can't "belt up" into the starting belt).
export function BeltIcon({ color, size = 20 }: { color: string; size?: number }) {
  return (
    <View
      style={{
        width: size * 1.4,
        height: size * 0.9,
        backgroundColor: color,
        borderRadius: 3,
        marginHorizontal: 4,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <View
        style={{
          width: size * 0.35,
          height: size * 0.22,
          backgroundColor: "rgba(0,0,0,0.25)",
          borderRadius: 999,
        }}
      />
    </View>
  );
}
