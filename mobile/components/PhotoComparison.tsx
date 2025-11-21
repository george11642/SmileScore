import React from 'react';
import { View, Text, StyleSheet, Image, TouchableOpacity, ScrollView, Platform } from 'react-native';
import { ArrowRight } from 'lucide-react-native';
import { useColorScheme } from 'react-native';
import { LightTheme, DarkTheme } from '../lib/theme';

type PhotoData = {
  url: string;
  angle: string;
};

type AnalysisWithPhotos = {
  id: string;
  score: number;
  created_at: string;
  photos: PhotoData[];
};

type PhotoComparisonProps = {
  analyses: AnalysisWithPhotos[];
  mode?: 'side-by-side' | 'timeline';
  onModeChange?: (mode: 'side-by-side' | 'timeline') => void;
  onAnalysisPress?: (analysisId: string) => void;
};

export function PhotoComparison({
  analyses,
  mode = 'side-by-side',
  onModeChange,
  onAnalysisPress,
}: PhotoComparisonProps) {
  const colorScheme = useColorScheme();
  const theme = colorScheme === 'dark' ? DarkTheme : LightTheme;

  if (analyses.length < 2) {
    return (
      <View style={[styles.container, { backgroundColor: theme.colors.card }]}>
        <Text style={[styles.emptyText, { color: theme.colors.textSecondary }]}>
          Complete at least 2 analyses with photos to compare progress
        </Text>
      </View>
    );
  }

  const recent = analyses[analyses.length - 1];
  const older = analyses[0];

  return (
    <View style={[styles.container, { backgroundColor: theme.colors.card }]}>
      <View style={styles.header}>
        <Text style={[styles.title, { color: theme.colors.text }]}>Photo Comparison</Text>
        {onModeChange && (
          <View style={styles.modeToggle}>
            <TouchableOpacity
              style={[
                styles.modeButton,
                mode === 'side-by-side' && styles.modeButtonActive,
                { backgroundColor: theme.colors.background },
              ]}
              onPress={() => onModeChange('side-by-side')}
            >
              <Text
                style={[
                  styles.modeButtonText,
                  { color: mode === 'side-by-side' ? theme.colors.primary : theme.colors.textSecondary },
                ]}
              >
                Side by Side
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.modeButton,
                mode === 'timeline' && styles.modeButtonActive,
                { backgroundColor: theme.colors.background },
              ]}
              onPress={() => onModeChange('timeline')}
            >
              <Text
                style={[
                  styles.modeButtonText,
                  { color: mode === 'timeline' ? theme.colors.primary : theme.colors.textSecondary },
                ]}
              >
                Timeline
              </Text>
            </TouchableOpacity>
          </View>
        )}
      </View>

      {mode === 'side-by-side' ? (
        <View style={styles.sideBySideContainer}>
          <View style={styles.comparisonPhoto}>
            <Image source={{ uri: older.photos[0]?.url }} style={styles.comparisonImage} resizeMode="cover" />
            <Text style={[styles.comparisonLabel, { color: theme.colors.textSecondary }]}>
              {new Date(older.created_at).toLocaleDateString()}
            </Text>
            <Text style={[styles.comparisonScore, { color: theme.colors.text }]}>Score: {older.score}</Text>
          </View>
          <ArrowRight size={24} color={theme.colors.primary} style={styles.arrowIcon} />
          <View style={styles.comparisonPhoto}>
            <Image source={{ uri: recent.photos[0]?.url }} style={styles.comparisonImage} resizeMode="cover" />
            <Text style={[styles.comparisonLabel, { color: theme.colors.textSecondary }]}>
              {new Date(recent.created_at).toLocaleDateString()}
            </Text>
            <Text style={[styles.comparisonScore, { color: theme.colors.text }]}>Score: {recent.score}</Text>
          </View>
        </View>
      ) : (
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <View style={styles.timelineContainer}>
            {analyses.map((item) => (
              <TouchableOpacity
                key={item.id}
                style={styles.timelineItem}
                onPress={() => onAnalysisPress?.(item.id)}
              >
                <Image source={{ uri: item.photos[0]?.url }} style={styles.timelineImage} resizeMode="cover" />
                <Text style={[styles.timelineDate, { color: theme.colors.textSecondary }]}>
                  {new Date(item.created_at).toLocaleDateString()}
                </Text>
                <Text style={[styles.timelineScore, { color: theme.colors.primary }]}>{item.score}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    borderRadius: 16,
    padding: 20,
    marginBottom: 20,
    ...(Platform.OS === 'web'
      ? { boxShadow: '0 2px 4px rgba(0, 0, 0, 0.1)' }
      : {
          shadowColor: '#000',
          shadowOffset: { width: 0, height: 2 },
          shadowOpacity: 0.1,
          shadowRadius: 4,
          elevation: 3,
        }),
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  title: {
    fontSize: 18,
    fontWeight: '700',
  },
  modeToggle: {
    flexDirection: 'row',
    gap: 8,
  },
  modeButton: {
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 8,
  },
  modeButtonActive: {
    borderWidth: 2,
  },
  modeButtonText: {
    fontSize: 12,
    fontWeight: '500',
  },
  sideBySideContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
  },
  comparisonPhoto: {
    flex: 1,
    alignItems: 'center',
  },
  comparisonImage: {
    width: 120,
    height: 120,
    borderRadius: 12,
    marginBottom: 8,
  },
  comparisonLabel: {
    fontSize: 12,
    marginBottom: 4,
  },
  comparisonScore: {
    fontSize: 14,
    fontWeight: '600',
  },
  arrowIcon: {
    marginHorizontal: 16,
  },
  timelineContainer: {
    flexDirection: 'row',
    paddingVertical: 8,
  },
  timelineItem: {
    marginRight: 16,
    alignItems: 'center',
  },
  timelineImage: {
    width: 100,
    height: 100,
    borderRadius: 12,
    marginBottom: 8,
  },
  timelineDate: {
    fontSize: 11,
    marginBottom: 4,
  },
  timelineScore: {
    fontSize: 16,
    fontWeight: '700',
  },
  emptyText: {
    textAlign: 'center',
    padding: 40,
    fontSize: 14,
  },
});

