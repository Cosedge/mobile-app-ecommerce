import React, { useEffect, useRef } from "react";
import { Animated, StyleSheet, View, ViewStyle } from "react-native";
import Colors from "@/constants/colors";

type Props = { width?: number | string; height?: number; borderRadius?: number; style?: ViewStyle };

export function Skeleton({ width = "100%", height = 16, borderRadius = 8, style }: Props) {
  const opacity = useRef(new Animated.Value(0.4)).current;

  useEffect(() => {
    const anim = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, { toValue: 1, duration: 700, useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 0.4, duration: 700, useNativeDriver: true }),
      ])
    );
    anim.start();
    return () => anim.stop();
  }, [opacity]);

  return (
    <Animated.View
      style={[
        {
          width: width as any,
          height,
          borderRadius,
          backgroundColor: Colors.border,
          opacity,
        },
        style,
      ]}
    />
  );
}

export function ProductCardSkeleton() {
  return (
    <View style={skeletonStyles.card}>
      <Skeleton height={180} borderRadius={12} style={{ marginBottom: 10 }} />
      <Skeleton height={10} width="50%" borderRadius={6} style={{ marginBottom: 8 }} />
      <Skeleton height={14} borderRadius={6} style={{ marginBottom: 6 }} />
      <Skeleton height={14} width="60%" borderRadius={6} />
    </View>
  );
}

const skeletonStyles = StyleSheet.create({
  card: {
    width: "48%",
    backgroundColor: Colors.surface,
    borderRadius: 16,
    padding: 12,
    borderWidth: 1,
    borderColor: Colors.border,
  },
});
