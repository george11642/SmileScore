import React, { useEffect, useState, useRef } from 'react';
import { Text, TextStyle, StyleSheet, TextProps } from 'react-native';
import { Easing } from 'react-native-reanimated';

interface AnimatedTextProps extends Omit<TextProps, 'style'> {
  value: number;
  style?: TextStyle;
  duration?: number;
  formatter?: (value: number) => string;
}

export function AnimatedText({ value, style, duration = 1000, formatter, ...props }: AnimatedTextProps) {
  const [displayValue, setDisplayValue] = useState(0);
  const animationRef = useRef<NodeJS.Timeout | null>(null);
  const startValueRef = useRef(0);
  const startTimeRef = useRef(0);

  useEffect(() => {
    // Clear any existing animation
    if (animationRef.current) {
      clearInterval(animationRef.current);
    }

    const startValue = displayValue;
    const endValue = value;
    const startTime = Date.now();
    startValueRef.current = startValue;
    startTimeRef.current = startTime;

    // Simple easeOut animation using requestAnimationFrame-like approach
    const animate = () => {
      const elapsed = Date.now() - startTimeRef.current;
      const progress = Math.min(elapsed / duration, 1);
      
      // EaseOut exponential
      const easeOutProgress = 1 - Math.pow(1 - progress, 3);
      
      const currentValue = Math.round(
        startValueRef.current + (endValue - startValueRef.current) * easeOutProgress
      );
      
      setDisplayValue(currentValue);

      if (progress < 1) {
        animationRef.current = setTimeout(animate, 16); // ~60fps
      }
    };

    animate();

    return () => {
      if (animationRef.current) {
        clearTimeout(animationRef.current);
      }
    };
  }, [value, duration]);

  return (
    <Text style={[styles.text, style]} {...props}>
      {formatter ? formatter(displayValue) : displayValue.toString()}
    </Text>
  );
}

const styles = StyleSheet.create({
  text: {
    padding: 0,
    color: 'black',
  },
});

