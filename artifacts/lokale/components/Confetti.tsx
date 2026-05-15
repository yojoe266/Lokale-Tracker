import React, { useEffect, useMemo, useRef } from 'react';
import { Animated, Dimensions, Easing, StyleSheet, View } from 'react-native';

import { C } from '@/lib/theme';

type Piece = {
  size: number;
  color: string;
  delay: number;
  duration: number;
  angle: number;
  distance: number;
  rotateStart: number;
  rotateEnd: number;
  shape: 'square' | 'rect' | 'circle';
};

const PALETTE = [
  C.primary,
  C.primaryHover,
  C.primarySoft,
  C.secondary,
  C.surfaceWarm,
  C.primary50,
];

function rand(min: number, max: number) {
  return min + Math.random() * (max - min);
}

function makePieces(count: number, maxRadius: number): Piece[] {
  const pieces: Piece[] = [];
  for (let i = 0; i < count; i++) {
    pieces.push({
      size: rand(6, 12),
      color: PALETTE[Math.floor(Math.random() * PALETTE.length)],
      delay: rand(0, 80),
      duration: rand(900, 1500),
      angle: Math.random() * Math.PI * 2,
      distance: rand(maxRadius * 0.45, maxRadius),
      rotateStart: rand(0, 360),
      rotateEnd: rand(360, 900) * (Math.random() < 0.5 ? -1 : 1),
      shape: (['square', 'rect', 'circle'] as const)[Math.floor(Math.random() * 3)],
    });
  }
  return pieces;
}

function Particle({ piece }: { piece: Piece }) {
  const progress = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const anim = Animated.timing(progress, {
      toValue: 1,
      duration: piece.duration,
      delay: piece.delay,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    });
    anim.start();
    return () => anim.stop();
  }, [progress, piece.duration, piece.delay]);

  const dx = Math.cos(piece.angle) * piece.distance;
  // Slight upward bias so the burst feels celebratory rather than gravity-down.
  const dy = Math.sin(piece.angle) * piece.distance - piece.distance * 0.15;
  // Add a small gravity-style drop at the tail of the animation.
  const fall = Math.abs(piece.distance) * 0.35;

  const translateX = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [0, dx],
  });
  const translateY = progress.interpolate({
    inputRange: [0, 0.6, 1],
    outputRange: [0, dy, dy + fall],
  });
  const rotate = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [`${piece.rotateStart}deg`, `${piece.rotateEnd}deg`],
  });
  const opacity = progress.interpolate({
    inputRange: [0, 0.05, 0.7, 1],
    outputRange: [0, 1, 1, 0],
  });
  const scale = progress.interpolate({
    inputRange: [0, 0.15, 1],
    outputRange: [0.4, 1, 0.9],
  });

  const w = piece.size;
  const h = piece.shape === 'rect' ? piece.size * 0.5 : piece.size;
  const borderRadius = piece.shape === 'circle' ? piece.size / 2 : 1;

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.piece,
        {
          width: w,
          height: h,
          marginLeft: -w / 2,
          marginTop: -h / 2,
          borderRadius,
          backgroundColor: piece.color,
          opacity,
          transform: [{ translateX }, { translateY }, { rotate }, { scale }],
        },
      ]}
    />
  );
}

type Props = {
  count?: number;
  trigger?: number | string;
};

export function Confetti({ count = 90, trigger }: Props) {
  const { width, height } = Dimensions.get('window');
  const maxRadius = Math.hypot(width, height) * 0.6;
  const pieces = useMemo(
    () => makePieces(count, maxRadius),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [count, maxRadius, trigger],
  );

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <View style={styles.origin}>
        {pieces.map((p, i) => (
          <Particle key={`${trigger ?? 'c'}-${i}`} piece={p} />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  origin: {
    position: 'absolute',
    left: '50%',
    top: '38%',
    width: 0,
    height: 0,
  },
  piece: {
    position: 'absolute',
    left: 0,
    top: 0,
  },
});
