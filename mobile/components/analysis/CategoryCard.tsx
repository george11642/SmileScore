/**
 * CategoryCard Component
 *
 * Individual category display with animated score and expandable tips section.
 * Shows category icon (emoji), name, animated score, and AI-generated tips on expand.
 */

import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  useColorScheme,
  Platform,
} from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
} from 'react-native-reanimated';
import { Category } from '../../lib/analysis/categoryData';
import AnimatedScore from './AnimatedScore';
import { LightTheme, DarkTheme } from '../../lib/theme';
import { ChevronDown, ChevronUp } from 'lucide-react-native';

interface CategoryCardProps {
  category: Category;
  index: number;
}

export default function CategoryCard({ category, index }: CategoryCardProps) {
  const colorScheme = useColorScheme();
  const theme = colorScheme === 'dark' ? DarkTheme : LightTheme;
  const [expanded, setExpanded] = useState(false);

  // Animated height for tips section
  const tipsHeight = useSharedValue(0);

  const toggleExpanded = () => {
    setExpanded(!expanded);
    // Animate tips section height
    tipsHeight.value = withSpring(expanded ? 0 : 1, {
      damping: 15,
      stiffness: 100,
    });
  };

  const tipsAnimatedStyle = useAnimatedStyle(() => ({
    maxHeight: tipsHeight.value * 1000, // Large enough to show all tips
    opacity: tipsHeight.value,
  }));

  return (
    <TouchableOpacity
      activeOpacity={0.8}
      onPress={toggleExpanded}
      style={[
        styles.card,
        {
          backgroundColor: theme.colors.card,
          borderColor: theme.colors.border,
        },
      ]}
    >
      {/* Header Row: Icon, Name, Score */}
      <View style={styles.header}>
        <View style={styles.leftSection}>
          {/* Icon with accent color background */}
          <View
            style={[
              styles.iconContainer,
              {
                backgroundColor: category.color + '20', // 20% opacity
              },
            ]}
          >
            <Text style={styles.icon}>{category.icon}</Text>
          </View>

          {/* Category Name */}
          <Text
            style={[
              styles.categoryName,
              {
                color: theme.colors.text,
              },
            ]}
          >
            {category.name}
          </Text>
        </View>

        {/* Score (right-aligned) */}
        <View style={styles.scoreContainer}>
          <AnimatedScore
            targetScore={category.score}
            delay={index * 150 + 300} // Stagger after card reveals
            fontSize={28}
            fontWeight="800"
            color={category.color}
          />
        </View>

        {/* Expand/collapse indicator */}
        <View style={styles.chevronContainer}>
          {expanded ? (
            <ChevronUp size={20} color={theme.colors.textSecondary} />
          ) : (
            <ChevronDown size={20} color={theme.colors.textSecondary} />
          )}
        </View>
      </View>

      {/* Tips Section (expandable) */}
      {expanded && (
        <Animated.View style={[styles.tipsSection, tipsAnimatedStyle]}>
          <View
            style={[
              styles.tipsDivider,
              {
                backgroundColor: theme.colors.border,
              },
            ]}
          />
          <View style={styles.tipsContent}>
            <Text
              style={[
                styles.tipsTitle,
                {
                  color: theme.colors.textSecondary,
                },
              ]}
            >
              Tips for Improvement
            </Text>
            {category.tips.map((tip, tipIndex) => (
              <View key={tipIndex} style={styles.tipRow}>
                <View
                  style={[
                    styles.tipBullet,
                    {
                      backgroundColor: category.color,
                    },
                  ]}
                />
                <Text
                  style={[
                    styles.tipText,
                    {
                      color: theme.colors.text,
                    },
                  ]}
                >
                  {tip}
                </Text>
              </View>
            ))}
          </View>
        </Animated.View>
      )}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 16,
    borderWidth: 1,
    marginBottom: 12,
    overflow: 'hidden',
    ...(Platform.OS === 'web' ? {
      boxShadow: '0 2px 8px rgba(0, 0, 0, 0.08)',
    } : {
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.08,
      shadowRadius: 8,
      elevation: 2,
    }),
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
  },
  leftSection: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  iconContainer: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  icon: {
    fontSize: 24,
  },
  categoryName: {
    fontSize: 16,
    fontWeight: '600',
    flex: 1,
  },
  scoreContainer: {
    marginLeft: 8,
    minWidth: 50,
    alignItems: 'flex-end',
  },
  chevronContainer: {
    marginLeft: 8,
  },
  tipsSection: {
    overflow: 'hidden',
  },
  tipsDivider: {
    height: 1,
    marginHorizontal: 16,
  },
  tipsContent: {
    padding: 16,
    paddingTop: 12,
  },
  tipsTitle: {
    fontSize: 13,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 12,
  },
  tipRow: {
    flexDirection: 'row',
    marginBottom: 12,
    alignItems: 'flex-start',
  },
  tipBullet: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginTop: 6,
    marginRight: 10,
    flexShrink: 0,
  },
  tipText: {
    fontSize: 14,
    lineHeight: 20,
    flex: 1,
  },
});
