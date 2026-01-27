import React, { useState, useRef, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  Dimensions,
  NativeScrollEvent,
  NativeSyntheticEvent,
  ListRenderItemInfo,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import LottieView from 'lottie-react-native';
import * as Haptics from 'expo-haptics';
import { useColorScheme } from 'react-native';
import { LightTheme, DarkTheme } from '../../lib/theme';
import { ProgressIndicator } from '../../components/onboarding/ProgressIndicator';
import { SkipButton } from '../../components/onboarding/SkipButton';
import { HapticButton } from '../../components/ui/HapticButton';
import { useResponsive } from '../../utils/useResponsive';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

interface Story {
  id: string;
  animation: any;
  title: string;
  subtitle: string;
  backgroundColor: string;
}

const STORIES: Story[] = [
  {
    id: 'journey',
    animation: require('../../assets/animations/smile-journey.json'),
    title: 'Track Your Smile Journey',
    subtitle: 'Scan your smile and watch your oral health improve over time',
    backgroundColor: '#ffffff',
  },
  {
    id: 'confidence',
    animation: require('../../assets/animations/confidence.json'),
    title: 'Boost Your Confidence',
    subtitle: 'A great smile opens doors in dating, career, and social life',
    backgroundColor: '#f8f9fa',
  },
  {
    id: 'health',
    animation: require('../../assets/animations/oral-health.json'),
    title: 'Improve Your Oral Health',
    subtitle: 'Get personalized recommendations to address dental concerns',
    backgroundColor: '#ffffff',
  },
  {
    id: 'unlock',
    animation: require('../../assets/animations/unlock-smile.json'),
    title: 'Ready to Unlock Your Best Smile?',
    subtitle: "Let's scan your smile - no account needed to start",
    backgroundColor: '#f8f9fa',
  },
];

interface StoryScreensProps {
  onComplete: () => void;
  onSkip?: () => void;
}

export default function StoryScreens({ onComplete, onSkip }: StoryScreensProps) {
  const colorScheme = useColorScheme();
  const theme = colorScheme === 'dark' ? DarkTheme : LightTheme;
  const { scaling, insets } = useResponsive();
  const [currentIndex, setCurrentIndex] = useState(0);
  const flatListRef = useRef<FlatList>(null);

  const handleSkip = () => {
    if (onSkip) {
      onSkip();
    } else {
      onComplete();
    }
  };

  const handleScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const offsetX = event.nativeEvent.contentOffset.x;
    const newIndex = Math.round(offsetX / SCREEN_WIDTH);

    if (newIndex !== currentIndex) {
      setCurrentIndex(newIndex);
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
  };

  const renderStorySlide = ({ item, index }: ListRenderItemInfo<Story>) => {
    const isLastSlide = index === STORIES.length - 1;

    return (
      <View
        style={[
          styles.slideContainer,
          {
            width: SCREEN_WIDTH,
            backgroundColor: colorScheme === 'dark'
              ? theme.colors.background
              : item.backgroundColor,
          },
        ]}
      >
        <View style={styles.animationContainer}>
          <LottieView
            source={item.animation}
            autoPlay
            loop
            style={[
              styles.animation,
              {
                width: scaling.scale(280),
                height: scaling.scale(280),
              },
            ]}
          />
        </View>

        <View style={styles.textContainer}>
          <Text
            style={[
              styles.title,
              {
                color: theme.colors.text,
                fontSize: scaling.moderateScale(28),
                lineHeight: scaling.moderateScale(36),
              },
            ]}
          >
            {item.title}
          </Text>
          <Text
            style={[
              styles.subtitle,
              {
                color: theme.colors.textSecondary,
                fontSize: scaling.moderateScale(16),
                lineHeight: scaling.moderateScale(24),
              },
            ]}
          >
            {item.subtitle}
          </Text>
        </View>

        {isLastSlide && (
          <View style={styles.buttonContainer}>
            <HapticButton
              title="Get Started"
              variant="primary"
              onPress={onComplete}
              gradientColors={theme.gradients.primary}
              style={styles.getStartedButton}
            />
          </View>
        )}
      </View>
    );
  };

  const styles = useMemo(() => {
    const rs = scaling.scale;
    const rvs = scaling.verticalScale;

    return StyleSheet.create({
      container: {
        flex: 1,
        backgroundColor: theme.colors.background,
      },
      header: {
        position: 'absolute',
        top: insets.top + rvs(16),
        right: rs(16),
        zIndex: 10,
      },
      slideContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        paddingHorizontal: rs(24),
      },
      animationContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        marginTop: rvs(40),
      },
      animation: {
        // Width and height set inline with responsive scaling
      },
      textContainer: {
        width: '100%',
        paddingHorizontal: rs(16),
        marginBottom: rvs(40),
      },
      title: {
        fontWeight: '800',
        fontFamily: 'PlusJakartaSans_800ExtraBold',
        textAlign: 'center',
        marginBottom: rvs(12),
      },
      subtitle: {
        fontFamily: 'PlusJakartaSans_500Medium',
        textAlign: 'center',
      },
      buttonContainer: {
        width: '100%',
        paddingHorizontal: rs(24),
        marginBottom: rvs(32),
      },
      getStartedButton: {
        width: '100%',
      },
      progressContainer: {
        position: 'absolute',
        bottom: insets.bottom + rvs(24),
        left: 0,
        right: 0,
        alignItems: 'center',
      },
    });
  }, [theme, scaling, insets]);

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <SkipButton onSkip={handleSkip} />
      </View>

      <FlatList
        ref={flatListRef}
        data={STORIES}
        renderItem={renderStorySlide}
        keyExtractor={(item) => item.id}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={handleScroll}
        scrollEventThrottle={16}
        bounces={false}
      />

      <View style={styles.progressContainer}>
        <ProgressIndicator total={STORIES.length} current={currentIndex} />
      </View>
    </SafeAreaView>
  );
}
