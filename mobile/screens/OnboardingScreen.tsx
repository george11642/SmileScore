import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { supabase } from '../lib/supabase/client';
import { useAuth } from '../lib/auth/context';
import { LightTheme, DarkTheme } from '../lib/theme';
import { useColorScheme } from 'react-native';

const BRUSHING_FREQUENCY = [
  { value: '1x_per_day', label: '1x per day' },
  { value: '2x_per_day', label: '2x per day' },
  { value: '3plus_per_day', label: '3+ times per day' },
] as const;

const FLOSSING_FREQUENCY = [
  { value: 'daily', label: 'Daily' },
  { value: 'weekly', label: 'Weekly' },
  { value: 'rarely', label: 'Rarely' },
  { value: 'never', label: 'Never' },
] as const;

const BRUSHING_TIMING = [
  { value: 'morning', label: 'Morning' },
  { value: 'night', label: 'Night' },
  { value: 'after_meals', label: 'After meals' },
  { value: 'multiple', label: 'Multiple times' },
] as const;

const TOOTHBRUSH_TYPE = [
  { value: 'manual', label: 'Manual' },
  { value: 'electric', label: 'Electric' },
  { value: 'both', label: 'Both' },
] as const;

const TOOTHPASTE_PREFERENCES = [
  { value: 'whitening', label: 'Whitening' },
  { value: 'sensitivity', label: 'Sensitivity' },
  { value: 'fluoride', label: 'Fluoride' },
  { value: 'natural', label: 'Natural' },
] as const;

export default function OnboardingScreen() {
  const navigation = useNavigation();
  const { user } = useAuth();
  const colorScheme = useColorScheme();
  const theme = colorScheme === 'dark' ? DarkTheme : LightTheme;
  const insets = useSafeAreaInsets();
  const [step, setStep] = useState(0);
  const [name, setName] = useState('');
  const [ageRange, setAgeRange] = useState<string>('');
  const [sensitivityConcerns, setSensitivityConcerns] = useState<string[]>([]);
  const [goals, setGoals] = useState<string[]>([]);
  const [brushingFrequency, setBrushingFrequency] = useState<string>('');
  const [flossingFrequency, setFlossingFrequency] = useState<string>('');
  const [mouthwashUsage, setMouthwashUsage] = useState(false);
  const [mouthwashFrequency, setMouthwashFrequency] = useState<string>('');
  const [tongueCleaning, setTongueCleaning] = useState(false);
  const [brushingTiming, setBrushingTiming] = useState<string[]>([]);
  const [toothbrushType, setToothbrushType] = useState<string>('');
  const [toothpastePreferences, setToothpastePreferences] = useState<string[]>([]);
  const [coffeeTeaFrequency, setCoffeeTeaFrequency] = useState<string>('');
  const [smokingVapingStatus, setSmokingVapingStatus] = useState<string>('');
  const [snackingHabits, setSnackingHabits] = useState<string>('');
  const [loading, setLoading] = useState(false);

  const toggleSelection = (array: string[], setArray: (arr: string[]) => void, value: string) => {
    if (array.includes(value)) {
      setArray(array.filter((item) => item !== value));
    } else {
      setArray([...array, value]);
    }
  };

  const handleNext = () => {
    if (step === 0 && !name.trim()) {
      Alert.alert('Error', 'Please enter your name');
      return;
    }
    if (step === 1 && !ageRange) {
      Alert.alert('Error', 'Please select your age range');
      return;
    }
    if (step === 4) {
      if (!brushingFrequency) {
        Alert.alert('Error', 'Please select your brushing frequency');
        return;
      }
      if (!flossingFrequency) {
        Alert.alert('Error', 'Please select your flossing frequency');
        return;
      }
    }
    if (step === 5 && !toothbrushType) {
      Alert.alert('Error', 'Please select your toothbrush type');
      return;
    }
    setStep(step + 1);
  };

  const handleSubmit = async () => {
    if (!user) {
      navigation.navigate('Login' as never);
      return;
    }

    setLoading(true);

    try {
      const { error: updateError } = await supabase
        .from('profiles')
        .update({
          name,
          age_range: ageRange,
          sensitivity_concerns: sensitivityConcerns,
          goals,
          brushing_frequency: brushingFrequency,
          flossing_frequency: flossingFrequency,
          mouthwash_usage: mouthwashUsage,
          mouthwash_frequency: mouthwashUsage ? mouthwashFrequency : null,
          tongue_cleaning: tongueCleaning,
          brushing_timing: brushingTiming,
          toothbrush_type: toothbrushType,
          toothpaste_preferences: toothpastePreferences,
          coffee_tea_frequency: coffeeTeaFrequency,
          smoking_vaping_status: smokingVapingStatus,
          snacking_habits: snackingHabits,
          onboarding_completed: true,
        })
        .eq('id', user.id);

      if (updateError) throw updateError;

      navigation.navigate('MainTabs' as never);
    } catch (err: any) {
      Alert.alert('Error', err.message || 'An error occurred');
    } finally {
      setLoading(false);
    }
  };

  const renderStep = () => {
    switch (step) {
      case 0:
        return (
          <View style={styles.stepContainer}>
            <Text style={[styles.title, { color: theme.colors.text }]}>What's your name?</Text>
            <TextInput
              style={[styles.input, { color: theme.colors.text, borderColor: theme.colors.border }]}
              value={name}
              onChangeText={setName}
              placeholder="Enter your name"
              placeholderTextColor={theme.colors.textSecondary}
            />
          </View>
        );
      case 1:
        return (
          <View style={styles.stepContainer}>
            <Text style={[styles.title, { color: theme.colors.text }]}>What's your age range?</Text>
            {['under_18', '18_24', '25_34', '35_44', '45_54', '55_64', '65_plus'].map((range) => (
              <TouchableOpacity
                key={range}
                style={[
                  styles.option,
                  { borderColor: theme.colors.border },
                  ageRange === range && { backgroundColor: theme.colors.primary + '20' },
                ]}
                onPress={() => setAgeRange(range)}
              >
                <Text style={[styles.optionText, { color: theme.colors.text }]}>
                  {range.replace('_', '-').replace('plus', '+')}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        );
      case 2:
        return (
          <View style={styles.stepContainer}>
            <Text style={[styles.title, { color: theme.colors.text }]}>
              Do you have any sensitivity concerns?
            </Text>
            <Text style={[styles.subtitle, { color: theme.colors.textSecondary }]}>
              Select all that apply
            </Text>
            {['sensitive_teeth', 'gum_bleeding', 'whitening_sensitivity'].map((concern) => (
              <TouchableOpacity
                key={concern}
                style={[
                  styles.option,
                  { borderColor: theme.colors.border },
                  sensitivityConcerns.includes(concern) && {
                    backgroundColor: theme.colors.primary + '20',
                  },
                ]}
                onPress={() => toggleSelection(sensitivityConcerns, setSensitivityConcerns, concern)}
              >
                <Text style={[styles.optionText, { color: theme.colors.text }]}>
                  {concern.replace('_', ' ').replace(/\b\w/g, (l) => l.toUpperCase())}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        );
      case 3:
        return (
          <View style={styles.stepContainer}>
            <Text style={[styles.title, { color: theme.colors.text }]}>What are your goals?</Text>
            <Text style={[styles.subtitle, { color: theme.colors.textSecondary }]}>
              Select all that apply
            </Text>
            {[
              'whiter_teeth',
              'less_bleeding',
              'fresher_breath',
              'better_brushing',
              'braces_friendly',
            ].map((goal) => (
              <TouchableOpacity
                key={goal}
                style={[
                  styles.option,
                  { borderColor: theme.colors.border },
                  goals.includes(goal) && { backgroundColor: theme.colors.primary + '20' },
                ]}
                onPress={() => toggleSelection(goals, setGoals, goal)}
              >
                <Text style={[styles.optionText, { color: theme.colors.text }]}>
                  {goal.replace('_', ' ').replace(/\b\w/g, (l) => l.toUpperCase())}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        );
      case 4:
        return (
          <View style={styles.stepContainer}>
            <Text style={[styles.title, { color: theme.colors.text }]}>Current Habits</Text>
            <Text style={[styles.subtitle, { color: theme.colors.textSecondary }]}>
              Tell us about your current oral hygiene habits
            </Text>

            <Text style={[styles.label, { color: theme.colors.text }]}>
              How often do you brush?
            </Text>
            {BRUSHING_FREQUENCY.map((freq) => (
              <TouchableOpacity
                key={freq.value}
                style={[
                  styles.option,
                  { borderColor: theme.colors.border },
                  brushingFrequency === freq.value && {
                    backgroundColor: theme.colors.primary + '20',
                  },
                ]}
                onPress={() => setBrushingFrequency(freq.value)}
              >
                <Text style={[styles.optionText, { color: theme.colors.text }]}>{freq.label}</Text>
              </TouchableOpacity>
            ))}

            <Text style={[styles.label, { color: theme.colors.text, marginTop: 16 }]}>
              Do you floss?
            </Text>
            {FLOSSING_FREQUENCY.map((freq) => (
              <TouchableOpacity
                key={freq.value}
                style={[
                  styles.option,
                  { borderColor: theme.colors.border },
                  flossingFrequency === freq.value && {
                    backgroundColor: theme.colors.primary + '20',
                  },
                ]}
                onPress={() => setFlossingFrequency(freq.value)}
              >
                <Text style={[styles.optionText, { color: theme.colors.text }]}>{freq.label}</Text>
              </TouchableOpacity>
            ))}

            <TouchableOpacity
              style={[
                styles.checkboxOption,
                { borderColor: theme.colors.border },
                mouthwashUsage && { backgroundColor: theme.colors.primary + '20' },
              ]}
              onPress={() => setMouthwashUsage(!mouthwashUsage)}
            >
              <Text style={[styles.optionText, { color: theme.colors.text }]}>
                Do you use mouthwash?
              </Text>
            </TouchableOpacity>
            {mouthwashUsage && (
              <TextInput
                style={[
                  styles.input,
                  { color: theme.colors.text, borderColor: theme.colors.border, marginTop: 8 },
                ]}
                value={mouthwashFrequency}
                onChangeText={setMouthwashFrequency}
                placeholder="How often? (e.g., daily, weekly)"
                placeholderTextColor={theme.colors.textSecondary}
              />
            )}

            <TouchableOpacity
              style={[
                styles.checkboxOption,
                { borderColor: theme.colors.border, marginTop: 16 },
                tongueCleaning && { backgroundColor: theme.colors.primary + '20' },
              ]}
              onPress={() => setTongueCleaning(!tongueCleaning)}
            >
              <Text style={[styles.optionText, { color: theme.colors.text }]}>
                Do you clean your tongue?
              </Text>
            </TouchableOpacity>

            <Text style={[styles.label, { color: theme.colors.text, marginTop: 16 }]}>
              When do you typically brush?
            </Text>
            <Text style={[styles.subtitle, { color: theme.colors.textSecondary }]}>
              Select all that apply
            </Text>
            {BRUSHING_TIMING.map((timing) => (
              <TouchableOpacity
                key={timing.value}
                style={[
                  styles.option,
                  { borderColor: theme.colors.border },
                  brushingTiming.includes(timing.value) && {
                    backgroundColor: theme.colors.primary + '20',
                  },
                ]}
                onPress={() => toggleSelection(brushingTiming, setBrushingTiming, timing.value)}
              >
                <Text style={[styles.optionText, { color: theme.colors.text }]}>
                  {timing.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        );
      case 5:
        return (
          <View style={styles.stepContainer}>
            <Text style={[styles.title, { color: theme.colors.text }]}>Equipment Preferences</Text>
            <Text style={[styles.subtitle, { color: theme.colors.textSecondary }]}>
              Tell us about your oral care equipment
            </Text>

            <Text style={[styles.label, { color: theme.colors.text }]}>Toothbrush type</Text>
            {TOOTHBRUSH_TYPE.map((type) => (
              <TouchableOpacity
                key={type.value}
                style={[
                  styles.option,
                  { borderColor: theme.colors.border },
                  toothbrushType === type.value && {
                    backgroundColor: theme.colors.primary + '20',
                  },
                ]}
                onPress={() => setToothbrushType(type.value)}
              >
                <Text style={[styles.optionText, { color: theme.colors.text }]}>{type.label}</Text>
              </TouchableOpacity>
            ))}

            <Text style={[styles.label, { color: theme.colors.text, marginTop: 16 }]}>
              Toothpaste preferences
            </Text>
            <Text style={[styles.subtitle, { color: theme.colors.textSecondary }]}>
              Select all that apply
            </Text>
            {TOOTHPASTE_PREFERENCES.map((pref) => (
              <TouchableOpacity
                key={pref.value}
                style={[
                  styles.option,
                  { borderColor: theme.colors.border },
                  toothpastePreferences.includes(pref.value) && {
                    backgroundColor: theme.colors.primary + '20',
                  },
                ]}
                onPress={() =>
                  toggleSelection(toothpastePreferences, setToothpastePreferences, pref.value)
                }
              >
                <Text style={[styles.optionText, { color: theme.colors.text }]}>
                  {pref.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        );
      case 6:
        return (
          <View style={styles.stepContainer}>
            <Text style={[styles.title, { color: theme.colors.text }]}>Lifestyle Factors</Text>
            <Text style={[styles.subtitle, { color: theme.colors.textSecondary }]}>
              These help us personalize your recommendations
            </Text>

            <Text style={[styles.label, { color: theme.colors.text }]}>
              Coffee/tea consumption frequency
            </Text>
            <TextInput
              style={[styles.input, { color: theme.colors.text, borderColor: theme.colors.border }]}
              value={coffeeTeaFrequency}
              onChangeText={setCoffeeTeaFrequency}
              placeholder="e.g., Daily, Weekly, Rarely"
              placeholderTextColor={theme.colors.textSecondary}
            />

            <Text style={[styles.label, { color: theme.colors.text, marginTop: 16 }]}>
              Smoking/vaping status
            </Text>
            <TextInput
              style={[styles.input, { color: theme.colors.text, borderColor: theme.colors.border }]}
              value={smokingVapingStatus}
              onChangeText={setSmokingVapingStatus}
              placeholder="e.g., Never, Occasional, Regular"
              placeholderTextColor={theme.colors.textSecondary}
            />

            <Text style={[styles.label, { color: theme.colors.text, marginTop: 16 }]}>
              Snacking habits
            </Text>
            <TextInput
              style={[styles.input, { color: theme.colors.text, borderColor: theme.colors.border }]}
              value={snackingHabits}
              onChangeText={setSnackingHabits}
              placeholder="e.g., Frequent, Moderate, Rare"
              placeholderTextColor={theme.colors.textSecondary}
            />
          </View>
        );
      default:
        return null;
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
      <ScrollView contentContainerStyle={[styles.scrollContent, { paddingTop: insets.top }]}>
        <View style={styles.header}>
          <Text style={[styles.headerTitle, { color: theme.colors.text }]}>
            Welcome to SmileScore!
          </Text>
          <Text style={[styles.stepIndicator, { color: theme.colors.textSecondary }]}>
            Step {step + 1} of 7
          </Text>
        </View>

        <View style={[styles.progressBar, { backgroundColor: theme.colors.border }]}>
          <View
            style={[
              styles.progressFill,
              { backgroundColor: theme.colors.primary, width: `${((step + 1) / 7) * 100}%` },
            ]}
          />
        </View>

        {renderStep()}

        <View style={styles.buttonContainer}>
          {step > 0 && (
            <TouchableOpacity
              style={[styles.button, styles.secondaryButton, { borderColor: theme.colors.border }]}
              onPress={() => setStep(step - 1)}
            >
              <Text style={[styles.buttonText, { color: theme.colors.text }]}>Previous</Text>
            </TouchableOpacity>
          )}
          {step < 6 ? (
            <TouchableOpacity
              style={[styles.button, styles.primaryButton, { backgroundColor: theme.colors.primary }]}
              onPress={handleNext}
            >
              <Text style={[styles.buttonText, { color: '#fff' }]}>Next</Text>
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              style={[
                styles.button,
                styles.primaryButton,
                { backgroundColor: theme.colors.primary },
                loading && styles.buttonDisabled,
              ]}
              onPress={handleSubmit}
              disabled={loading}
            >
              {loading ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={[styles.buttonText, { color: '#fff' }]}>Complete Setup</Text>
              )}
            </TouchableOpacity>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollContent: {
    padding: 20,
  },
  header: {
    marginBottom: 20,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 8,
  },
  stepIndicator: {
    fontSize: 14,
  },
  progressBar: {
    height: 4,
    borderRadius: 2,
    marginBottom: 24,
  },
  progressFill: {
    height: '100%',
    borderRadius: 2,
  },
  stepContainer: {
    marginBottom: 24,
  },
  title: {
    fontSize: 20,
    fontWeight: '600',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 14,
    marginBottom: 16,
  },
  label: {
    fontSize: 16,
    fontWeight: '500',
    marginBottom: 8,
    marginTop: 8,
  },
  input: {
    borderWidth: 1,
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    marginBottom: 8,
  },
  option: {
    borderWidth: 1,
    borderRadius: 8,
    padding: 16,
    marginBottom: 8,
  },
  checkboxOption: {
    borderWidth: 1,
    borderRadius: 8,
    padding: 16,
    marginBottom: 8,
  },
  optionText: {
    fontSize: 16,
  },
  buttonContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 24,
    gap: 12,
  },
  button: {
    flex: 1,
    padding: 16,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryButton: {
    minHeight: 50,
  },
  secondaryButton: {
    borderWidth: 1,
  },
  buttonDisabled: {
    opacity: 0.5,
  },
  buttonText: {
    fontSize: 16,
    fontWeight: '600',
  },
});

