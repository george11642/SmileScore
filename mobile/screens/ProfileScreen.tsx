import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../lib/auth/context';
import { Trophy, FileText, ShoppingBag, BookOpen, Bell, Settings, BarChart3, Users } from 'lucide-react-native';
import { useColorScheme } from 'react-native';
import { LightTheme, DarkTheme } from '../lib/theme';

export default function ProfileScreen({ navigation }: any) {
  const { user, signOut } = useAuth();
  const colorScheme = useColorScheme();
  const theme = colorScheme === 'dark' ? DarkTheme : LightTheme;
  const insets = useSafeAreaInsets();

  const handleSignOut = async () => {
    await signOut();
    navigation.reset({
      index: 0,
      routes: [{ name: 'Login' }],
    });
  };

  const menuItems = [
    { icon: Trophy, label: 'Achievements', screen: 'Achievements', color: '#f59e0b' },
    { icon: FileText, label: 'Dentist Integration', screen: 'Dentist', color: '#667eea' },
    { icon: ShoppingBag, label: 'Product Recommendations', screen: 'Products', color: '#764ba2' },
    { icon: BookOpen, label: 'Educational Content', screen: 'Learn', color: '#10b981' },
    { icon: Bell, label: 'Notification Settings', screen: 'NotificationSettings', color: '#ef4444' },
    { icon: Settings, label: 'Subscription', screen: 'Subscription', color: '#64748b' },
  ];

  // Additional menu items that may need conditional rendering
  const additionalMenuItems = [
    { icon: BarChart3, label: 'Progress & Analytics', screen: 'Progress', color: '#667eea' },
    { icon: Users, label: 'Affiliate Dashboard', screen: 'AffiliateDashboard', color: '#764ba2' },
  ];

  return (
    <ScrollView 
      style={[styles.container, { backgroundColor: theme.colors.background }]}
      contentContainerStyle={{ paddingTop: insets.top }}
    >
      <View style={styles.content}>
        <Text style={[styles.title, { color: theme.colors.text }]}>Profile</Text>

        <View style={[styles.section, { backgroundColor: theme.colors.card }]}>
          <Text style={[styles.label, { color: theme.colors.textSecondary }]}>Email</Text>
          <Text style={[styles.value, { color: theme.colors.text }]}>{user?.email}</Text>
        </View>

        <View style={styles.menuSection}>
          <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>Features</Text>
          {menuItems.map((item) => {
            const Icon = item.icon;
            return (
              <TouchableOpacity
                key={item.screen}
                style={[styles.menuItem, { backgroundColor: theme.colors.card }]}
                onPress={() => navigation.navigate(item.screen)}
              >
                <View style={[styles.menuIconContainer, { backgroundColor: item.color + '20' }]}>
                  <Icon size={24} color={item.color} />
                </View>
                <Text style={[styles.menuLabel, { color: theme.colors.text }]}>{item.label}</Text>
              </TouchableOpacity>
            );
          })}
          {additionalMenuItems.map((item) => {
            const Icon = item.icon;
            return (
              <TouchableOpacity
                key={item.screen}
                style={[styles.menuItem, { backgroundColor: theme.colors.card }]}
                onPress={() => navigation.navigate(item.screen)}
              >
                <View style={[styles.menuIconContainer, { backgroundColor: item.color + '20' }]}>
                  <Icon size={24} color={item.color} />
                </View>
                <Text style={[styles.menuLabel, { color: theme.colors.text }]}>{item.label}</Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <TouchableOpacity
          style={[styles.button, styles.dangerButton, { backgroundColor: '#ef4444' }]}
          onPress={handleSignOut}
        >
          <Text style={styles.buttonText}>Sign Out</Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    padding: 20,
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    marginBottom: 24,
  },
  section: {
    borderRadius: 12,
    padding: 16,
    marginBottom: 20,
  },
  label: {
    fontSize: 12,
    marginBottom: 4,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  value: {
    fontSize: 16,
    fontWeight: '600',
  },
  menuSection: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 12,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
  },
  menuIconContainer: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  menuLabel: {
    fontSize: 16,
    fontWeight: '500',
    flex: 1,
  },
  button: {
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
    marginBottom: 12,
  },
  dangerButton: {
    marginTop: 20,
  },
  buttonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
});

