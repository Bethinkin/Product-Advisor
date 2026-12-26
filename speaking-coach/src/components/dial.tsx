import { useEffect, useState } from "react";
import { AccessibilityInfo, Image, StyleSheet, useWindowDimensions, View } from "react-native";
import Svg, { Line, Text as SvgText } from "react-native-svg";
import { color, font } from "../theme";

const HAND = { ratio: 137 / 900, pivot: 0.924 };

/** The watch face. One turn of the hand is the time limit. The clock beside it carries the same time as text. */
export function Dial({ limitSeconds, elapsedMs }: { limitSeconds: number; elapsedMs: number }) {
  const [reduceMotion, setReduceMotion] = useState(false);
  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setReduceMotion, () => {});
    const sub = AccessibilityInfo.addEventListener("reduceMotionChanged", setReduceMotion);
    return () => sub.remove();
  }, []);
  // With Reduce Motion on, the hand jumps once a second.
  const seconds = reduceMotion ? Math.floor(elapsedMs / 1000) : elapsedMs / 1000;

  const { width, height } = useWindowDimensions();
  const size = Math.min(width - 40, height * 0.42);
  const c = size / 2;
  const at = (turn: number, radius: number) => ({
    x: c + radius * Math.sin(turn * 2 * Math.PI),
    y: c - radius * Math.cos(turn * 2 * Math.PI),
  });
  const handHeight = c / HAND.pivot;
  const handWidth = handHeight * HAND.ratio;

  return (
    <View
      accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
      style={{ width: size, height: size, alignSelf: "center" }}
    >
      <Svg width={size} height={size}>
        {Array.from({ length: 60 }, (_, i) => {
          const major = i % 10 === 0;
          const from = at(i / 60, c - 1);
          const to = at(i / 60, c - (major ? 20 : 11));
          return (
            <Line
              key={i} x1={from.x} y1={from.y} x2={to.x} y2={to.y}
              stroke={color.ink} strokeWidth={major ? 2.5 : 1} opacity={major ? 1 : 0.6}
            />
          );
        })}
        {[1, 2, 3, 4, 5, 6].map((i) => {
          const p = at(i / 6, c - 40);
          return (
            <SvgText key={i} x={p.x} y={p.y + 9} textAnchor="middle" fontFamily={font.narrow} fontSize={26} fill={color.ink}>
              {(limitSeconds / 6) * i}
            </SvgText>
          );
        })}
      </Svg>
      <Image
        source={require("../../assets/dial/hand.png")}
        style={[StyleSheet.absoluteFill, {
          left: c - handWidth / 2, top: 0, width: handWidth, height: handHeight,
          transformOrigin: ["50%", `${HAND.pivot * 100}%`, 0],
          transform: [{ rotate: `${(seconds / limitSeconds) * 360}deg` }],
        }]}
      />
    </View>
  );
}
