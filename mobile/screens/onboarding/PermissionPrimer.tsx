import React from 'react';
import { View, Text, StyleSheet, Modal, Dimensions, Pressable } from 'react-native';
import { MotiView } from 'moti';
import { useColorScheme } from 'react-native';
import { LightTheme, DarkTheme } from '../../lib/theme';
import { HapticButton } from '../../components/ui/HapticButton';
import { Bell } from 'lucide-react-native';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

export interface PermissionPrimerProps {
  visible: boolean;
  onAccept: () => void;
  onDecline: () => void;
}

export function PermissionPrimer({
  visible,
  onAccept,
  onDecline,
}: PermissionPrimerProps) {
  const colorScheme = useColorScheme();
  const theme = colorScheme === 'dark' ? DarkTheme : LightTheme;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
    >
      <Pressable
        style={[
          styles.backdrop,
          {
            backgroundColor: 'rgba(0, 0, 0, 0.5)',
          },
        ]}
        onPress={onDecline}
      >
        <Pressable onPress={(e) => e.stopPropagation()}>
          <MotiView
            from={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{
              type: 'spring',
              damping: 15,
              stiffness: 150,
            }}
            style={[
              styles.card,
              {
                backgroundColor: theme.colors.card,
                borderColor: theme.colors.border,
              },
            ]}
          >
            {/* Icon */}
            <View
              style={[
                styles.iconContainer,
                {
                  backgroundColor: theme.colors.primary + '20',
                },
              ]}
            >
              <Bell size={40} color={theme.colors.primary} strokeWidth={2} />
            </View>

            {/* Title */}
            <Text
              style={[
                styles.title,
                {
                  color: theme.colors.text,
                },
              ]}
            >
              Stay On Track With Your Smile Goals
            </Text>

            {/* Description */}
            <Text
              style={[
                styles.description,
                {
                  color: theme.colors.textSecondary,
                },
              ]}
            >
              Get helpful reminders to:
            </Text>

            {/* Benefits list */}
            <View style={styles.benefitsList}>
              <BenefitItem
                text="Track your smile progress weekly"
                theme={theme}
              />
              <BenefitItem
                text="Complete follow-up scans"
                theme={theme}
              />
              <BenefitItem
                text="Learn tips to improve your score"
                theme={theme}
              />
            </View>

            {/* Primary action */}
            <HapticButton
              title="Enable Notifications"
              onPress={onAccept}
              variant="primary"
              gradientColors={theme.gradients.primary}
              style={styles.acceptButton}
            />

            {/* Secondary action */}
            <HapticButton
              title="Not Now"
              onPress={onDecline}
              variant="ghost"
              style={styles.declineButton}
            />
          </MotiView>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

interface BenefitItemProps {
  text: string;
  theme: typeof LightTheme;
}

function BenefitItem({ text, theme }: BenefitItemProps) {
  return (
    <View style={styles.benefitItem}>
      <Text
        style={[
          styles.benefitBullet,
          {
            color: theme.colors.primary,
          },
        ]}
      >
        •
      </Text>
      <Text
        style={[
          styles.benefitText,
          {
            color: theme.colors.text,
          },
        ]}
      >
        {text}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
  },
  card: {
    width: SCREEN_WIDTH - 48,
    maxWidth: 400,
    borderRadius: 24,
    borderWidth: 1,
    padding: 32,
    alignItems: 'center',
  },
  iconContainer: {
    width: 80,
    height: 80,
    borderRadius: 40,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 24,
  },
  title: {
    fontSize: 24,
    fontWeight: '800',
    fontFamily: 'PlusJakartaSans_800ExtraBold',
    textAlign: 'center',
    marginBottom: 16,
    lineHeight: 32,
  },
  description: {
    fontSize: 16,
    fontFamily: 'PlusJakartaSans_500Medium',
    textAlign: 'center',
    marginBottom: 12,
  },
  benefitsList: {
    width: '100%',
    marginBottom: 24,
  },
  benefitItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 12,
    paddingLeft: 8,
  },
  benefitBullet: {
    fontSize: 24,
    fontWeight: '700',
    marginRight: 12,
    marginTop: -4,
  },
  benefitText: {
    flex: 1,
    fontSize: 16,
    fontFamily: 'PlusJakartaSans_500Medium',
    lineHeight: 24,
  },
  acceptButton: {
    width: '100%',
    marginBottom: 12,
  },
  declineButton: {
    alignSelf: 'center',
  },
});
