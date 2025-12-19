import React, { useRef, useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  Platform,
  Share,
  Alert,
  Image,
} from 'react-native';
import { useAuth } from '../lib/auth/context';
import { supabase } from '../lib/supabase/client';
import { useColorScheme } from 'react-native';
import { LightTheme, DarkTheme } from '../lib/theme';
import { Share2, Download, Sparkles } from 'lucide-react-native';
import ViewShot from 'react-native-view-shot';
import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import QRCode from 'react-native-qrcode-svg';

type ShareCardProps = {
  analysisId: string;
  score: number;
  previousScore?: number;
  daysDiff?: number;
  onShareComplete?: () => void;
};

export function ShareCard({
  analysisId,
  score,
  previousScore,
  daysDiff,
  onShareComplete,
}: ShareCardProps) {
  const { user } = useAuth();
  const colorScheme = useColorScheme();
  const theme = colorScheme === 'dark' ? DarkTheme : LightTheme;
  const viewShotRef = useRef<ViewShot>(null);
  const [generating, setGenerating] = useState(false);
  const [referralUrl, setReferralUrl] = useState<string>('');
  const [userName, setUserName] = useState<string>('');

  useEffect(() => {
    if (user) {
      loadUserData();
    }
  }, [user]);

  const loadUserData = async () => {
    if (!user) return;

    try {
      // Load profile for name
      const { data: profile } = await supabase
        .from('profiles')
        .select('name')
        .eq('id', user.id)
        .single();

      if (profile?.name) {
        setUserName(profile.name);
      }

      // Load or create affiliate referral URL
      const { data: affiliate } = await supabase
        .from('affiliates')
        .select('referral_code')
        .eq('user_id', user.id)
        .single();

      const appUrl = process.env.EXPO_PUBLIC_APP_URL || 'https://smile-score.com';
      const code = affiliate?.referral_code || user.id.substring(0, 8).toUpperCase();
      if (code) {
        setReferralUrl(`${appUrl}/ref/${code}`);
      } else {
        console.error('Referral code is missing');
        setReferralUrl('');
      }
    } catch (error) {
      console.error('Error loading user data:', error);
    }
  };

  const generateShareCardImage = async (): Promise<string | null> => {
    if (!viewShotRef.current) return null;

    try {
      const uri = await viewShotRef.current.capture();
      return uri;
    } catch (error) {
      console.error('Error capturing share card:', error);
      Alert.alert('Error', 'Failed to generate share card image.');
      return null;
    }
  };

  const uploadShareCard = async (uri: string): Promise<string | null> => {
    if (!user) return null;

    try {
      const filename = `share-cards/${user.id}/${Date.now()}.png`;
      const fileData = await FileSystem.readAsStringAsync(uri, {
        encoding: FileSystem.EncodingType.Base64,
      });

      const { error } = await supabase.storage
        .from('user-photos')
        .upload(filename, decode(fileData), {
          contentType: 'image/png',
          upsert: false,
        });

      if (error) {
        console.error('Upload failed:', error);
        return null;
      }

      return filename;
    } catch (error) {
      console.error('Upload error:', error);
      return null;
    }
  };

  // Helper to decode base64
  const decode = (base64: string): Uint8Array => {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
    let bufferLength = base64.length * 0.75;
    if (base64[base64.length - 1] === '=') {
      bufferLength--;
      if (base64[base64.length - 2] === '=') {
        bufferLength--;
      }
    }

    const bytes = new Uint8Array(bufferLength);
    let p = 0;

    for (let i = 0; i < base64.length; i += 4) {
      const encoded1 = chars.indexOf(base64[i]);
      const encoded2 = chars.indexOf(base64[i + 1]);
      const encoded3 = chars.indexOf(base64[i + 2]);
      const encoded4 = chars.indexOf(base64[i + 3]);

      bytes[p++] = (encoded1 << 2) | (encoded2 >> 4);
      bytes[p++] = ((encoded2 & 15) << 4) | (encoded3 >> 2);
      bytes[p++] = ((encoded3 & 3) << 6) | (encoded4 & 63);
    }

    return bytes;
  };

  const handleShare = async () => {
    setGenerating(true);

    try {
      const imageUri = await generateShareCardImage();
      if (!imageUri) {
        Alert.alert('Error', 'Failed to generate share card');
        return;
      }

      // Upload to storage in background
      uploadShareCard(imageUri);

      // Share using native share sheet
      const isAvailable = await Sharing.isAvailableAsync();
      if (isAvailable) {
        await Sharing.shareAsync(imageUri, {
          mimeType: 'image/png',
          dialogTitle: 'Share your SmileScore',
        });
        onShareComplete?.();
      } else {
        // Fallback to React Native Share
        await Share.share({
          message: `Check out my SmileScore: ${score}! ${referralUrl}`,
          url: imageUri,
        });
        onShareComplete?.();
      }
    } catch (error: any) {
      console.error('Share failed:', error);
      Alert.alert('Error', error.message || 'Failed to share');
    } finally {
      setGenerating(false);
    }
  };

  const handleDownload = async () => {
    setGenerating(true);

    try {
      const imageUri = await generateShareCardImage();
      if (!imageUri) {
        Alert.alert('Error', 'Failed to generate share card');
        return;
      }

      // Upload to storage
      await uploadShareCard(imageUri);

      // Save to device (on mobile, this will save to photos)
      if (Platform.OS !== 'web') {
        const filename = `smilescore-${score}-${Date.now()}.png`;
        const fileUri = `${FileSystem.documentDirectory}${filename}`;
        await FileSystem.copyAsync({
          from: imageUri,
          to: fileUri,
        });

        Alert.alert('Success', 'Share card saved to your device');
      } else {
        // Web: trigger download
        const link = document.createElement('a');
        link.href = imageUri;
        link.download = `smilescore-${score}-${Date.now()}.png`;
        link.click();
      }

      onShareComplete?.();
    } catch (error: any) {
      console.error('Download failed:', error);
      Alert.alert('Error', error.message || 'Failed to download');
    } finally {
      setGenerating(false);
    }
  };

  const improvement = previousScore && daysDiff ? score - previousScore : null;
  const improvementText = improvement
    ? improvement > 0
      ? `Score improved by +${improvement} in ${daysDiff} days`
      : `Score changed by ${improvement} in ${daysDiff} days`
    : null;

  return (
    <View style={styles.container}>
      <ViewShot
        ref={viewShotRef}
        options={{ format: 'png', quality: 0.9 }}
        style={styles.shotContainer}
      >
        <View style={[styles.card, { backgroundColor: theme.colors.card }]}>
          {/* Card Header */}
          <View style={[styles.cardHeader, { backgroundColor: theme.colors.primary }]}>
            <Sparkles size={32} color="#fff" />
            <Text style={styles.cardTitle}>SmileScore</Text>
          </View>

          {/* Score Display */}
          <View style={styles.scoreSection}>
            <Text style={[styles.scoreValue, { color: theme.colors.primary }]}>{score}</Text>
            <Text style={[styles.scoreLabel, { color: theme.colors.textSecondary }]}>Current Score</Text>
          </View>

          {/* Improvement Section */}
          {improvementText && (
            <View style={styles.improvementSection}>
              <Text style={[styles.improvementText, { color: theme.colors.text }]}>{improvementText}</Text>
              {previousScore && (
                <Text style={[styles.previousScore, { color: theme.colors.textSecondary }]}>
                  Previous: {previousScore}
                </Text>
              )}
            </View>
          )}

          {/* QR Code and Referral */}
          {referralUrl && (
            <View style={styles.referralSection}>
              <View style={styles.qrContainer}>
                <QRCode value={referralUrl} size={100} />
              </View>
              <Text style={[styles.referralText, { color: theme.colors.textSecondary }]}>
                Try SmileScore today!
              </Text>
              <Text style={[styles.referralUrl, { color: theme.colors.primary }]} numberOfLines={1}>
                {referralUrl}
              </Text>
            </View>
          )}

          {/* Disclaimer */}
          <Text style={[styles.disclaimer, { color: theme.colors.textSecondary }]}>
            Not a replacement for professional dental care
          </Text>
        </View>
      </ViewShot>

      {/* Action Buttons */}
      <View style={styles.actions}>
        <TouchableOpacity
          style={[styles.button, styles.shareButton, { backgroundColor: theme.colors.primary }]}
          onPress={handleShare}
          disabled={generating}
        >
          {generating ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <>
              <Share2 size={20} color="#fff" />
              <Text style={styles.buttonText}>Share</Text>
            </>
          )}
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.button, styles.downloadButton, { borderColor: theme.colors.primary }]}
          onPress={handleDownload}
          disabled={generating}
        >
          <Download size={20} color={theme.colors.primary} />
          <Text style={[styles.buttonTextOutline, { color: theme.colors.primary }]}>Save</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginVertical: 20,
  },
  shotContainer: {
    backgroundColor: 'transparent',
  },
  card: {
    borderRadius: 20,
    padding: 24,
    alignItems: 'center',
    minWidth: 300,
    ...(Platform.OS === 'web'
      ? { boxShadow: '0 4px 12px rgba(0, 0, 0, 0.15)' }
      : {
          shadowColor: '#000',
          shadowOffset: { width: 0, height: 4 },
          shadowOpacity: 0.15,
          shadowRadius: 12,
          elevation: 8,
        }),
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    paddingHorizontal: 24,
    borderRadius: 16,
    marginBottom: 24,
    gap: 12,
  },
  cardTitle: {
    fontSize: 24,
    fontWeight: '700',
    color: '#fff',
  },
  scoreSection: {
    alignItems: 'center',
    marginBottom: 20,
  },
  scoreValue: {
    fontSize: 72,
    fontWeight: '800',
    marginBottom: 8,
  },
  scoreLabel: {
    fontSize: 16,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  improvementSection: {
    alignItems: 'center',
    marginBottom: 24,
    paddingHorizontal: 20,
  },
  improvementText: {
    fontSize: 18,
    fontWeight: '600',
    textAlign: 'center',
    marginBottom: 8,
  },
  previousScore: {
    fontSize: 14,
  },
  referralSection: {
    alignItems: 'center',
    marginBottom: 20,
    paddingTop: 20,
    borderTopWidth: 1,
    borderTopColor: '#e2e8f0',
    width: '100%',
  },
  qrContainer: {
    backgroundColor: '#fff',
    padding: 12,
    borderRadius: 12,
    marginBottom: 12,
  },
  referralText: {
    fontSize: 14,
    marginBottom: 8,
    textAlign: 'center',
  },
  referralUrl: {
    fontSize: 12,
    textAlign: 'center',
    paddingHorizontal: 12,
  },
  disclaimer: {
    fontSize: 11,
    textAlign: 'center',
    fontStyle: 'italic',
    marginTop: 12,
  },
  actions: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 20,
  },
  button: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 12,
    gap: 8,
  },
  shareButton: {
    // backgroundColor set inline
  },
  downloadButton: {
    backgroundColor: 'transparent',
    borderWidth: 2,
  },
  buttonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  buttonTextOutline: {
    fontSize: 16,
    fontWeight: '600',
  },
});

