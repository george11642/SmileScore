import React, { useState, useRef, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Alert, ActivityIndicator, Image, Dimensions, Animated, Platform } from 'react-native';
import { Camera, Flashlight, RotateCcw, Loader, Sparkles, Image as ImageIcon } from 'lucide-react-native';
import { CameraView, CameraType, useCameraPermissions } from 'expo-camera';
import * as ImagePicker from 'expo-image-picker';
import { supabase } from '../../lib/supabase/client';
import { useAuth } from '../../lib/auth/context';
import { handleError } from '../../utils/errorHandler';
import { SwitchCamera, Zap, Circle, X, Check } from 'lucide-react-native';
import { useColorScheme } from 'react-native';
import { LightTheme, DarkTheme } from '../../lib/theme';
import { getApiUrl } from '../../lib/utils/apiUrl';

const { width, height } = Dimensions.get('window');

// Web-compatible camera component
function WebCamera({ onPhotoCapture, navigation, currentAngle, angleInstructions }: { 
  onPhotoCapture: (uri: string) => void; 
  navigation: any;
  currentAngle: PhotoAngle;
  angleInstructions: { main: string; sub: string };
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [hasPermission, setHasPermission] = useState(false);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [isVideoReady, setIsVideoReady] = useState(false);

  useEffect(() => {
    const requestCameraPermission = async () => {
      try {
        const mediaStream = await navigator.mediaDevices.getUserMedia({
          video: { 
            facingMode: 'user',
            width: { ideal: 1280 },
            height: { ideal: 720 }
          }
        });
        setStream(mediaStream);
        setHasPermission(true);
      } catch (error) {
        console.error('Error accessing camera:', error);
        Alert.alert('Camera Error', 'Unable to access camera. Please check permissions.');
      }
    };

    requestCameraPermission();

    return () => {
      if (stream) {
        stream.getTracks().forEach(track => track.stop());
      }
    };
  }, []);

  // Use a separate useEffect to attach stream when video element is ready
  // This must be called before any conditional returns to follow Rules of Hooks
  useEffect(() => {
    if (Platform.OS === 'web' && stream) {
      // Wait for video element to be available
      const attachStream = () => {
        if (videoRef.current) {
          console.log('Attaching stream to video element');
          videoRef.current.srcObject = stream;
          
          const handleLoadedMetadata = () => {
            console.log('Video metadata loaded');
            if (videoRef.current) {
              videoRef.current.play()
                .then(() => {
                  console.log('Video playing successfully');
                  setIsVideoReady(true);
                })
                .catch(err => {
                  console.error('Error playing video:', err);
                  // Set ready anyway - video might be ready even if play fails
                  setIsVideoReady(true);
                });
            }
          };
          
          const handleCanPlay = () => {
            console.log('Video can play');
            setIsVideoReady(true);
          };
          
          videoRef.current.addEventListener('loadedmetadata', handleLoadedMetadata);
          videoRef.current.addEventListener('canplay', handleCanPlay);
          
          // If already loaded, trigger immediately
          if (videoRef.current.readyState >= 2) {
            console.log('Video already loaded, playing immediately');
            handleLoadedMetadata();
          }
          
          return () => {
            if (videoRef.current) {
              videoRef.current.removeEventListener('loadedmetadata', handleLoadedMetadata);
              videoRef.current.removeEventListener('canplay', handleCanPlay);
            }
          };
        }
        return null;
      };
      
      // Try immediately
      const cleanup = attachStream();
      
      // Also try after a short delay in case element isn't mounted yet
      const timeoutId = setTimeout(() => {
        attachStream();
      }, 100);
      
      return () => {
        clearTimeout(timeoutId);
        if (cleanup) cleanup();
      };
    }
  }, [stream]);

  const takePhoto = () => {
    if (!videoRef.current || !canvasRef.current) return;

    const video = videoRef.current;
    const canvas = canvasRef.current;
    const context = canvas.getContext('2d');

    if (!context) return;

    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    context.drawImage(video, 0, 0, canvas.width, canvas.height);

    // Convert canvas to blob
    canvas.toBlob((blob) => {
      if (blob) {
        const uri = URL.createObjectURL(blob);
        onPhotoCapture(uri);
      }
    }, 'image/jpeg', 0.8);
  };

  if (!hasPermission) {
    return (
      <View style={styles.container}>
        <Text style={styles.text}>Requesting camera permission...</Text>
        <TouchableOpacity
          style={styles.button}
          onPress={() => window.location.reload()}
        >
          <Text style={styles.buttonText}>Retry</Text>
        </TouchableOpacity>
      </View>
    );
  }

  // For React Native Web, we need to render HTML elements using createElement
  // since JSX doesn't support raw HTML elements
  if (Platform.OS === 'web') {
    const React = require('react');
    
    const videoElement = React.createElement('video', {
      ref: videoRef,
      autoPlay: true,
      playsInline: true,
      muted: true,
      style: {
        width: '100%',
        height: '100%',
        objectFit: 'cover',
        backgroundColor: '#000',
        position: 'absolute',
        top: 0,
        left: 0,
        zIndex: 0,
      },
    });
    
    const canvasElement = React.createElement('canvas', {
      ref: canvasRef,
      style: { display: 'none' },
    });

    return (
      <View style={styles.container}>
        {videoElement}
        {canvasElement}
        {/* Loading overlay - only show when not ready */}
        {!isVideoReady && hasPermission && (
          <View style={styles.loadingOverlay}>
            <Text style={styles.text}>Loading camera...</Text>
          </View>
        )}
        {/* Camera Guide Overlay */}
        {isVideoReady && (
          <View style={styles.webOverlay}>
            {/* Header Controls */}
            <View style={styles.headerControls}>
              <TouchableOpacity
                style={styles.iconButton}
                onPress={() => navigation.goBack()}
              >
                <X size={24} color="#fff" />
              </TouchableOpacity>
            </View>

            {/* Camera Guide */}
            <View style={styles.guideContainer}>
              <View style={styles.frameGuide}>
                <View style={styles.cornerTL} />
                <View style={styles.cornerTR} />
                <View style={styles.cornerBL} />
                <View style={styles.cornerBR} />
              </View>
              <View style={styles.tipsContainer}>
                <Camera size={20} color="#fff" style={styles.tipsIcon} />
                <View>
                  <Text style={styles.guideText}>{angleInstructions.main}</Text>
                  <Text style={styles.subGuideText}>{angleInstructions.sub}</Text>
                </View>
              </View>
            </View>
          </View>
        )}
        <View style={styles.webControls}>
          <TouchableOpacity style={styles.webCaptureButton} onPress={takePhoto}>
            <Circle size={80} color="white" />
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Text style={styles.text}>Camera not supported on this platform</Text>
    </View>
  );
}

type PhotoAngle = 'front' | 'left' | 'right' | 'top' | 'bottom';

export default function CameraScreen({ navigation, route }: any) {
  const [facing, setFacing] = useState<CameraType>('front');
  const [permission, requestPermission] = useCameraPermissions();
  const [capturedPhotos, setCapturedPhotos] = useState<Array<{uri: string, angle: PhotoAngle}>>([]);
  const [currentAngleIndex, setCurrentAngleIndex] = useState(0);
  const [uploading, setUploading] = useState(false);
  const [flashMode, setFlashMode] = useState<'on' | 'off'>('off');
  const [isTakingPhoto, setIsTakingPhoto] = useState(false);
  const [isPickingPhoto, setIsPickingPhoto] = useState(false);
  const [countdown, setCountdown] = useState(0);
  const cameraRef = useRef<CameraView>(null);
  const { user } = useAuth();
  const colorScheme = useColorScheme();
  const theme = colorScheme === 'dark' ? DarkTheme : LightTheme;
  const isFirstTime = route?.params?.isFirstTime || false;

  // Photo sequence: required angles first, optional ones can be skipped
  const requiredAngles: PhotoAngle[] = ['front'];
  const optionalAngles: PhotoAngle[] = ['left', 'right', 'top', 'bottom'];
  const [includeOptional, setIncludeOptional] = useState(false);
  
  const photoSequence = includeOptional 
    ? [...requiredAngles, ...optionalAngles] 
    : [...requiredAngles, ...optionalAngles.slice(0, 2)]; // Include left and right by default, but they're optional
  
  const currentAngle = photoSequence[currentAngleIndex];
  const isLastPhoto = currentAngleIndex === photoSequence.length - 1;
  const capturedPhoto = capturedPhotos.find(p => p.angle === currentAngle);
  const isOptionalAngle = optionalAngles.includes(currentAngle);
  const isRequiredAngle = requiredAngles.includes(currentAngle);

  // Animation values
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const scaleAnim = useRef(new Animated.Value(1)).current;
  const captureButtonScale = useRef(new Animated.Value(1)).current;

  // Define getAngleInstructions before it's used
  const getAngleInstructions = (angle: PhotoAngle): { main: string; sub: string } => {
    if (isFirstTime) {
      // Enhanced instructions for first-time users
      switch (angle) {
        case 'front':
          return {
            main: 'Center your smile in the frame',
            sub: 'Make sure your teeth are clearly visible. Good lighting helps!',
          };
        case 'left':
          return {
            main: 'Turn your head to the left',
            sub: 'Show your left side teeth and gums. Take your time!',
          };
        case 'right':
          return {
            main: 'Turn your head to the right',
            sub: 'Show your right side teeth and gums. You\'re doing great!',
          };
        case 'top':
          return {
            main: 'Show your upper teeth',
            sub: 'Tilt your head back slightly. Almost done!',
          };
        case 'bottom':
          return {
            main: 'Show your lower teeth',
            sub: 'Tilt your head forward slightly. Last one!',
          };
        default:
          return {
            main: 'Position your smile in the frame',
            sub: 'Make sure your teeth are clearly visible',
          };
      }
    } else {
      // Standard instructions
      switch (angle) {
        case 'front':
          return {
            main: 'Center your smile in the frame',
            sub: 'Good lighting + clear view = better results',
          };
        case 'left':
          return {
            main: 'Turn your head to the left',
            sub: 'Show your left side teeth and gums',
          };
        case 'right':
          return {
            main: 'Turn your head to the right',
            sub: 'Show your right side teeth and gums',
          };
        case 'top':
          return {
            main: 'Show your upper teeth',
            sub: 'Tilt your head back slightly',
          };
        case 'bottom':
          return {
            main: 'Show your lower teeth',
            sub: 'Tilt your head forward slightly',
          };
        default:
          return {
            main: 'Position your smile in the frame',
            sub: 'Make sure your teeth are clearly visible',
          };
      }
    }
  };

  useEffect(() => {
    if (permission && !permission.granted) {
      requestPermission();
    }
  }, [permission, requestPermission]);

  const uploadAndAnalyze = async () => {
    if (capturedPhotos.length === 0 || !user) return;

    setUploading(true);

    try {
      console.log('🚀 [CameraScreen] Starting analysis process with', capturedPhotos.length, 'photos...');
      const startTime = Date.now();

      // Get session token for authentication
      console.log('🔐 [CameraScreen] Getting session token...');
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        throw new Error('Not authenticated. Please log in again.');
      }
      if (!session.access_token) {
        throw new Error('Session token missing. Please log in again.');
      }
      console.log('✅ [CameraScreen] Session token obtained');

      // Upload photos directly to Supabase Storage
      console.log('📤 [CameraScreen] Uploading photos to Supabase Storage...');
      const timestamp = Date.now();
      const uploadedPhotos = await Promise.all(
        capturedPhotos.map(async (photo, index) => {
          console.log(`📷 [CameraScreen] Uploading photo ${index + 1}/${capturedPhotos.length} (${photo.angle})...`);
          
          // Read photo as blob
          const response = await fetch(photo.uri);
          const blob = await response.blob();
          
          // Convert blob to base64 for upload
          const base64Data = await new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onloadend = () => {
              const result = reader.result as string;
              const base64 = result.split(',')[1];
              resolve(base64);
            };
            reader.onerror = reject;
            reader.readAsDataURL(blob);
          });

          // Decode base64 to Uint8Array for Supabase upload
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

          const fileName = `${user.id}/${timestamp}-${index}-${photo.angle}.jpg`;
          const fileData = decode(base64Data);

          console.log(`📤 [CameraScreen] Uploading to path: ${fileName}`);
          console.log(`📤 [CameraScreen] File size: ${fileData.length} bytes`);
          console.log(`📤 [CameraScreen] User ID: ${user.id}`);

          const { data: uploadData, error: uploadError } = await supabase.storage
            .from('user-photos')
            .upload(fileName, fileData, {
              contentType: 'image/jpeg',
              upsert: false,
            });

          if (uploadError) {
            console.error(`❌ [CameraScreen] Upload error details:`, {
              message: uploadError.message,
              statusCode: uploadError.statusCode,
              error: uploadError.error,
              fileName,
              userId: user.id,
            });
            throw new Error(`Upload failed for ${photo.angle} photo: ${uploadError.message} (Status: ${uploadError.statusCode || 'unknown'})`);
          }

          console.log(`✅ [CameraScreen] Photo ${index + 1} uploaded to ${fileName}`);
          return {
            storage_path: fileName,
            angle: photo.angle,
          };
        })
      );

      const uploadTime = Date.now() - startTime;
      console.log(`✅ [CameraScreen] Uploaded ${uploadedPhotos.length} photos to storage in ${uploadTime}ms`);

      // Call analysis API with storage paths
      const apiUrl = getApiUrl().replace(/\/$/, ''); // Remove trailing slash if present
      const analysisEndpoint = `${apiUrl}/api/analyses/create`;
      console.log('Calling analysis API at:', analysisEndpoint);
      console.log('Request started at:', new Date().toISOString());

      // Create a timeout promise (60 seconds for OpenAI processing)
      const timeoutPromise = new Promise<Response>((_, reject) => {
        setTimeout(() => {
          reject(new Error('Analysis request timed out after 60 seconds. Please try again.'));
        }, 60000); // 60 second timeout
      });

      // Create the fetch promise
      const headers = {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${session.access_token}`,
      };
      console.log('📤 [CameraScreen] Sending request with headers:', {
        'Content-Type': headers['Content-Type'],
        'Authorization': `Bearer ${session.access_token.substring(0, 20)}...`,
        'Token length': session.access_token.length,
      });
      
      console.log('📤 [CameraScreen] Request body:', {
        photoCount: uploadedPhotos.length,
        photos: uploadedPhotos.map(p => ({ path: p.storage_path, angle: p.angle })),
        bodySize: JSON.stringify({ photos_data: uploadedPhotos }).length,
      });

      // Create AbortController for timeout handling (AbortSignal.timeout not available in React Native)
      const abortController = new AbortController();
      const timeoutId = setTimeout(() => {
        abortController.abort();
      }, 65000); // 65 seconds (slightly longer than our timeout promise)

      const fetchPromise = fetch(analysisEndpoint, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          photos_data: uploadedPhotos, // Now sending storage paths instead of base64
        }),
        signal: abortController.signal,
      })
        .finally(() => {
          // Clear timeout if request completes before timeout
          clearTimeout(timeoutId);
        })
        .catch((fetchError: any) => {
          // Log fetch errors separately
          console.error('❌ [CameraScreen] Fetch error:', {
            name: fetchError.name,
            message: fetchError.message,
            cause: fetchError.cause,
            aborted: fetchError.name === 'AbortError',
          });
          throw fetchError;
        });

      // Race between fetch and timeout
      const analysisResponse = await Promise.race([fetchPromise, timeoutPromise]);
      console.log('✅ [CameraScreen] Analysis API response received at:', new Date().toISOString());
      console.log('📊 [CameraScreen] Analysis API response status:', analysisResponse.status);
      console.log('📊 [CameraScreen] Analysis API response headers:', Object.fromEntries(analysisResponse.headers.entries()));

      console.log('Analysis API response status:', analysisResponse.status);

      // Check content type before parsing
      const contentType = analysisResponse.headers.get('content-type') || '';
      const isJson = contentType.includes('application/json');
      
      console.log('Response content-type:', contentType, 'isJson:', isJson);

      // Handle non-JSON responses (HTML error pages, etc.)
      if (!isJson) {
        const textResponse = await analysisResponse.text();
        console.error('Received non-JSON response:', textResponse.substring(0, 500));
        
        let errorMessage = 'Invalid response from server';
        
        if (textResponse.trim().startsWith('<!DOCTYPE') || textResponse.trim().startsWith('<html')) {
          // HTML response - likely endpoint doesn't exist or server error
          if (analysisResponse.status === 404 || analysisResponse.status === 200) {
            errorMessage = 'Analysis endpoint not found. The API route /api/analyses/create may not exist. Please check your backend configuration.';
          } else if (analysisResponse.status === 401 || analysisResponse.status === 403) {
            errorMessage = 'Authentication failed. Please log in again.';
          } else {
            errorMessage = `Server returned HTML instead of JSON (status ${analysisResponse.status}). Please check your API endpoint.`;
          }
        } else {
          errorMessage = `Unexpected response format (status ${analysisResponse.status}). Expected JSON but received: ${contentType}`;
        }
        
        throw new Error(errorMessage);
      }

      // Handle error responses with JSON
      if (!analysisResponse.ok) {
        let errorMessage = `Analysis failed with status ${analysisResponse.status}`;
        
        try {
          const errorData = await analysisResponse.json();
          errorMessage = errorData.error || errorData.message || errorMessage;
          console.error('Analysis API error:', errorData);
        } catch (jsonError) {
          console.error('Failed to parse error JSON:', jsonError);
          errorMessage = `Server error (${analysisResponse.status}). Please try again.`;
        }
        
        throw new Error(errorMessage);
      }

      // Parse successful JSON response
      try {
        const analysisData = await analysisResponse.json();
        console.log('Analysis completed successfully:', analysisData);
        
        // Navigate FIRST before updating database to prevent navigator stack changes
        if (isFirstTime) {
          console.log('🎉 [CameraScreen] Navigating to FirstAnalysisCelebration with:', {
            analysisId: analysisData.id,
            score: analysisData.score,
          });
          
          // Use replace to ensure navigation happens even if stack changes
          try {
            navigation.replace('FirstAnalysisCelebration', { 
              analysisId: analysisData.id,
              score: analysisData.score,
            });
            console.log('✅ [CameraScreen] Navigation to FirstAnalysisCelebration completed');
          } catch (navError) {
            console.error('❌ [CameraScreen] Navigation error:', navError);
            // Fallback: try navigate instead
            navigation.navigate('FirstAnalysisCelebration', { 
              analysisId: analysisData.id,
              score: analysisData.score,
            });
          }
          
          // Note: Database update happens in FirstAnalysisCelebration screen after it mounts
          // This ensures navigation completes before RootNavigator switches stacks
        } else {
          navigation.navigate('AnalysisDetail', { id: analysisData.id });
        }
      } catch (jsonError) {
        console.error('Failed to parse success JSON:', jsonError);
        throw new Error('Failed to parse server response. Please try again.');
      }
    } catch (error: any) {
      console.error('Detailed uploadAndAnalyze error:', error);
      console.error('Error name:', error.name);
      console.error('Error message:', error.message);
      console.error('Error stack:', error.stack);
      handleError(error, 'uploadAndAnalyze');
    } finally {
      setUploading(false);
    }
  };

  const handleRetake = () => {
    const updatedPhotos = capturedPhotos.filter(p => p.angle !== currentAngle);
    setCapturedPhotos(updatedPhotos);
    fadeAnim.setValue(0);
  };

  const handleContinue = () => {
    if (isLastPhoto) {
      // All photos captured, proceed to upload
      uploadAndAnalyze();
    } else {
      // Move to next angle
      setCurrentAngleIndex(currentAngleIndex + 1);
      fadeAnim.setValue(0);
    }
  };

  const handleSkipOptional = () => {
    // Skip current optional angle (2nd or 3rd photo) and move to next, or proceed to analysis if it's the last
    if (isLastPhoto) {
      // If this is the last photo, proceed to analysis
      uploadAndAnalyze();
    } else {
      // Skip this optional angle and move to next photo
      setCurrentAngleIndex(currentAngleIndex + 1);
      fadeAnim.setValue(0);
    }
  };

  const handleSkipToAnalysis = () => {
    // Skip remaining photos (left and right) and proceed directly to analysis
    // Remove any captured photos for 'left' and 'right' angles
    const filteredPhotos = capturedPhotos.filter(p => p.angle !== 'left' && p.angle !== 'right');
    setCapturedPhotos(filteredPhotos);
    // Proceed directly to analysis
    uploadAndAnalyze();
  };

  // Use web camera for web platform
  if (Platform.OS === 'web') {
    if (capturedPhoto && currentAngle) {
      const angleLabel = currentAngle.charAt(0).toUpperCase() + currentAngle.slice(1);
      return (
        <View style={styles.container}>
          <Image source={{ uri: capturedPhoto.uri }} style={styles.previewImage} />
          <View style={styles.previewHeader}>
            <Text style={styles.previewTitle}>Review {angleLabel} Photo</Text>
            <Text style={styles.previewSubtitle}>
              {isLastPhoto 
                ? 'All photos captured! Ready to analyze?' 
                : `Photo ${currentAngleIndex + 1} of ${photoSequence.length}`}
            </Text>
          </View>
          {/* Skip button: Show "Skip remaining photos" after 1st photo, or "Skip this photo" for 2nd/3rd photos */}
          {currentAngleIndex === 0 && photoSequence.length > 1 && (
            <TouchableOpacity
              style={styles.skipButton}
              onPress={handleSkipToAnalysis}
              disabled={uploading}
            >
              <Text style={styles.skipButtonText}>Skip remaining photos</Text>
            </TouchableOpacity>
          )}
          {/* Skip this photo button for 2nd and 3rd photos (left and right) */}
          {isOptionalAngle && currentAngleIndex > 0 && (
            <TouchableOpacity
              style={styles.skipButton}
              onPress={handleSkipOptional}
              disabled={uploading}
            >
              <Text style={styles.skipButtonText}>
                {isLastPhoto ? 'Skip & Analyze' : 'Skip this photo'}
              </Text>
            </TouchableOpacity>
          )}
          <View style={styles.previewActions}>
            <TouchableOpacity
              style={[styles.previewButton, { backgroundColor: theme.colors.textSecondary }]}
              onPress={handleRetake}
              disabled={uploading}
            >
              <RotateCcw size={20} color="white" />
              <Text style={styles.previewButtonText}>Retake</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.previewButton, { backgroundColor: theme.colors.primary }]}
              onPress={handleContinue}
              disabled={uploading}
            >
              {uploading ? (
                <Loader size={20} color="white" />
              ) : isLastPhoto ? (
                <Sparkles size={20} color="white" />
              ) : (
                <Check size={20} color="white" />
              )}
              <Text style={styles.previewButtonText}>
                {uploading ? 'Analyzing...' : isLastPhoto ? 'Analyze' : 'Continue'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      );
    }

    return (
      <WebCamera 
        onPhotoCapture={(uri) => {
          if (currentAngle) {
            const updatedPhotos = capturedPhotos.filter(p => p.angle !== currentAngle);
            updatedPhotos.push({ uri, angle: currentAngle });
            setCapturedPhotos(updatedPhotos);
          }
        }} 
        navigation={navigation}
        currentAngle={currentAngle}
        angleInstructions={getAngleInstructions(currentAngle)}
      />
    );
  }

  if (!permission) {
    return <View style={styles.container} />;
  }

  if (!permission.granted) {
    return (
      <View style={styles.container}>
        <Text style={styles.text}>We need your permission to use the camera</Text>
        <TouchableOpacity style={styles.button} onPress={requestPermission}>
          <Text style={styles.buttonText}>Grant Permission</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const takePicture = async () => {
    if (!cameraRef.current || isTakingPhoto) return;

    setIsTakingPhoto(true);

    // Animate capture button
    Animated.sequence([
      Animated.timing(captureButtonScale, {
        toValue: 1.2,
        duration: 100,
        useNativeDriver: Platform.OS !== 'web',
      }),
      Animated.timing(captureButtonScale, {
        toValue: 1,
        duration: 100,
        useNativeDriver: Platform.OS !== 'web',
      }),
    ]).start();

    try {
      // Start countdown for better UX
      setCountdown(3);
      for (let i = 3; i > 0; i--) {
        setCountdown(i);
        await new Promise(resolve => setTimeout(resolve, 800));
      }
      setCountdown(0);

      const photo = await cameraRef.current.takePictureAsync({
        quality: 0.8,
        base64: false,
      });

      if (photo && currentAngle) {
        // Add photo to captured photos array
        const updatedPhotos = capturedPhotos.filter(p => p.angle !== currentAngle);
        updatedPhotos.push({ uri: photo.uri, angle: currentAngle });
        setCapturedPhotos(updatedPhotos);
        
        // Animate photo capture
        Animated.timing(fadeAnim, {
          toValue: 1,
          duration: 300,
          useNativeDriver: Platform.OS !== 'web',
        }).start();
      }
    } catch (error) {
      Alert.alert('Error', 'Failed to take picture');
    } finally {
      setIsTakingPhoto(false);
    }
  };

  const pickPhotoFromLibrary = async () => {
    if (isTakingPhoto || isPickingPhoto) return;

    try {
      setIsPickingPhoto(true);
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission needed', 'Please allow photo library access to upload a picture.');
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        quality: 0.8,
      });

      if (result.canceled || !result.assets?.length) {
        return;
      }

      const selected = result.assets[0];
      if (!selected.uri) {
        Alert.alert('Error', 'Could not load selected image.');
        return;
      }

      const updatedPhotos = capturedPhotos.filter(p => p.angle !== currentAngle);
      updatedPhotos.push({ uri: selected.uri, angle: currentAngle });
      setCapturedPhotos(updatedPhotos);

      // Animate photo capture to keep UX consistent
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 300,
        useNativeDriver: Platform.OS !== 'web',
      }).start();
    } catch (error) {
      console.error('pickPhotoFromLibrary error:', error);
      Alert.alert('Error', 'Failed to pick photo from library');
    } finally {
      setIsPickingPhoto(false);
    }
  };

  if (capturedPhoto) {
    const angleLabel = currentAngle ? currentAngle.charAt(0).toUpperCase() + currentAngle.slice(1) : '';
    
    return (
      <View style={styles.container}>
        <View style={styles.previewHeader}>
          <View style={styles.previewHeaderContent}>
            <Sparkles size={24} color="#667eea" />
            <View>
              <Text style={styles.previewTitle}>Review {angleLabel} Photo</Text>
              <Text style={styles.previewSubtitle}>
                {isLastPhoto 
                  ? 'All photos captured! Ready to analyze?' 
                  : `Photo ${currentAngleIndex + 1} of ${photoSequence.length}`}
              </Text>
            </View>
          </View>
        </View>

        <Animated.View style={[styles.previewContainer, { opacity: fadeAnim }]}>
          <Image
            source={{ uri: capturedPhoto.uri }}
            style={styles.previewImage}
            resizeMode="contain"
          />
          {uploading && (
            <View style={styles.processingOverlay}>
              <View style={[styles.processingCard, { backgroundColor: theme.colors.card }]}>
                <Loader size={32} color={theme.colors.primary} />
                <Text style={[styles.processingText, { color: theme.colors.text }]}>Uploading photos...</Text>
                <Text style={[styles.processingSubtext, { color: theme.colors.textSecondary }]}>Preparing your analysis</Text>
              </View>
            </View>
          )}
        </Animated.View>

        {/* Skip button: Show "Skip remaining photos" after 1st photo, or "Skip this photo" for 2nd/3rd photos */}
        {currentAngleIndex === 0 && photoSequence.length > 1 && (
          <TouchableOpacity
            style={styles.skipButton}
            onPress={handleSkipToAnalysis}
            disabled={uploading}
          >
            <Text style={styles.skipButtonText}>Skip remaining photos</Text>
          </TouchableOpacity>
        )}
        {/* Skip this photo button for 2nd and 3rd photos (left and right) */}
        {isOptionalAngle && currentAngleIndex > 0 && (
          <TouchableOpacity
            style={styles.skipButton}
            onPress={handleSkipOptional}
            disabled={uploading}
          >
            <Text style={styles.skipButtonText}>
              {isLastPhoto ? 'Skip & Analyze' : 'Skip this photo'}
            </Text>
          </TouchableOpacity>
        )}

        <View style={styles.actionButtonsContainer}>
          <TouchableOpacity
            style={[styles.actionButton, styles.retakeButton, { backgroundColor: theme.colors.textSecondary }]}
            onPress={handleRetake}
            disabled={uploading}
          >
            <RotateCcw size={24} color="#fff" />
            <Text style={styles.actionButtonText}>Retake</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.actionButton, styles.uploadButton, { backgroundColor: theme.colors.primary }]}
            onPress={handleContinue}
            disabled={uploading}
          >
            {uploading ? (
              <ActivityIndicator color="#fff" size="small" />
            ) : (
              <>
                {isLastPhoto ? (
                  <>
                    <Sparkles size={24} color="#fff" />
                    <Text style={styles.actionButtonText}>Analyze</Text>
                  </>
                ) : (
                  <>
                    <Check size={24} color="#fff" />
                    <Text style={styles.actionButtonText}>Continue</Text>
                  </>
                )}
              </>
            )}
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <CameraView
        ref={cameraRef}
        style={styles.camera}
        facing={facing}
        mode="picture"
        enableTorch={flashMode === 'on'}
      />
      {/* Overlay positioned absolutely to avoid CameraView children warning */}
        <View style={styles.overlay}>
          {/* Header Controls */}
          <View style={styles.headerControls}>
            <TouchableOpacity
              style={styles.iconButton}
              onPress={() => setFlashMode(flashMode === 'off' ? 'on' : 'off')}
            >
              <Flashlight size={24} color={flashMode === 'on' ? '#FFD700' : '#fff'} />
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.iconButton}
              onPress={() => navigation.goBack()}
            >
              <X size={24} color="#fff" />
            </TouchableOpacity>
          </View>

          {/* Progress Indicator */}
          <View style={styles.progressContainer}>
            <Text style={styles.progressText}>
              Photo {currentAngleIndex + 1} of {photoSequence.length}
            </Text>
            <View style={styles.progressBar}>
              {photoSequence.map((angle, index) => (
                <View
                  key={angle}
                  style={[
                    styles.progressDot,
                    index <= currentAngleIndex && styles.progressDotActive,
                    capturedPhotos.some(p => p.angle === angle) && styles.progressDotCompleted,
                  ]}
                />
              ))}
            </View>
          </View>

          {/* Camera Guide */}
          <View style={styles.guideContainer}>
            <View style={styles.frameGuide}>
              {/* Countdown Display - centered inside the frame guide */}
              {countdown > 0 && (
                <Animated.View style={[styles.countdownContainer, {
                  transform: [{ scale: scaleAnim }]
                }]}>
                  <Text style={styles.countdownText}>{countdown}</Text>
                </Animated.View>
              )}
              <View style={styles.cornerTL} />
              <View style={styles.cornerTR} />
              <View style={styles.cornerBL} />
              <View style={styles.cornerBR} />
            </View>
            <View style={styles.tipsContainer}>
              <Camera size={20} color="#fff" style={styles.tipsIcon} />
              <View>
                <Text style={styles.guideText}>{getAngleInstructions(currentAngle).main}</Text>
                <Text style={styles.subGuideText}>{getAngleInstructions(currentAngle).sub}</Text>
              </View>
            </View>
          </View>
        </View>

      {/* Bottom Controls */}
      <View style={styles.bottomControls}>
        <TouchableOpacity
          style={styles.controlButton}
          onPress={() => setFacing(facing === 'back' ? 'front' : 'back')}
        >
          <SwitchCamera size={24} color="#fff" />
        </TouchableOpacity>

        <Animated.View style={{ transform: [{ scale: captureButtonScale }] }}>
          <TouchableOpacity
            style={[styles.captureButton, isTakingPhoto && styles.captureButtonDisabled]}
            onPress={takePicture}
            disabled={isTakingPhoto}
          >
            <View style={styles.captureButtonOuter}>
              <View style={styles.captureButtonInner} />
            </View>
          </TouchableOpacity>
        </Animated.View>

        <TouchableOpacity
          style={[styles.controlButton, isPickingPhoto && styles.captureButtonDisabled]}
          onPress={pickPhotoFromLibrary}
          disabled={isPickingPhoto}
        >
          {isPickingPhoto ? (
            <ActivityIndicator color="#fff" size="small" />
          ) : (
            <ImageIcon size={24} color="#fff" />
          )}
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000',
  },
  camera: {
    flex: 1,
  },
  overlay: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'space-between',
    padding: 20,
    pointerEvents: 'box-none',
  },
  headerControls: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 40,
  },
  countdownContainer: {
    position: 'absolute',
    top: '50%',
    left: '50%',
    marginTop: -50, // Half of height (100/2)
    marginLeft: -50, // Half of width (100/2)
    backgroundColor: 'rgba(0,0,0,0.8)',
    borderRadius: 50,
    width: 100,
    height: 100,
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 10,
    // Ensure it's centered within the frameGuide box
  },
  countdownText: {
    color: '#fff',
    fontSize: 48,
    fontWeight: 'bold',
  },
  guideContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    flex: 1,
  },
  frameGuide: {
    width: width * 0.8,
    height: width * 0.6,
    borderRadius: 20,
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.4)',
    position: 'relative',
    ...(Platform.OS === 'web' ? {
      boxShadow: '0 0 10px rgba(0, 0, 0, 0.5)',
    } : {
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 0 },
      shadowOpacity: 0.5,
      shadowRadius: 10,
      elevation: 10,
    }),
  },
  cornerTL: {
    position: 'absolute',
    top: -3,
    left: -3,
    width: 40,
    height: 40,
    borderTopWidth: 5,
    borderLeftWidth: 5,
    borderColor: '#667eea',
    borderTopLeftRadius: 20,
  },
  cornerTR: {
    position: 'absolute',
    top: -3,
    right: -3,
    width: 40,
    height: 40,
    borderTopWidth: 5,
    borderRightWidth: 5,
    borderColor: '#667eea',
    borderTopRightRadius: 20,
  },
  cornerBL: {
    position: 'absolute',
    bottom: -3,
    left: -3,
    width: 40,
    height: 40,
    borderBottomWidth: 5,
    borderLeftWidth: 5,
    borderColor: '#667eea',
    borderBottomLeftRadius: 20,
  },
  cornerBR: {
    position: 'absolute',
    bottom: -3,
    right: -3,
    width: 40,
    height: 40,
    borderBottomWidth: 5,
    borderRightWidth: 5,
    borderColor: '#667eea',
    borderBottomRightRadius: 20,
  },
  tipsContainer: {
    marginTop: 24,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.7)',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  tipsIcon: {
    marginRight: 12,
  },
  guideText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
    textAlign: 'left',
  },
  subGuideText: {
    color: '#ccc',
    fontSize: 12,
    marginTop: 2,
    textAlign: 'left',
  },
  bottomControls: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    paddingVertical: 40,
    paddingHorizontal: 20,
    backgroundColor: 'rgba(0,0,0,0.8)',
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.1)',
  },
  controlButton: {
    width: 50,
    height: 50,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 25,
    backgroundColor: 'rgba(255,255,255,0.15)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
  },
  iconButton: {
    padding: 12,
    borderRadius: 20,
    backgroundColor: 'rgba(0,0,0,0.5)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  captureButton: {
    marginTop: -25,
  },
  captureButtonDisabled: {
    opacity: 0.6,
  },
  captureButtonOuter: {
    width: 80,
    height: 80,
    borderRadius: 40,
    borderWidth: 4,
    borderColor: '#fff',
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.1)',
  },
  captureButtonInner: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#fff',
    ...(Platform.OS === 'web' ? {
      boxShadow: '0 2px 4px rgba(0, 0, 0, 0.3)',
    } : {
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.3,
      shadowRadius: 4,
      elevation: 5,
    }),
  },
  previewHeader: {
    marginTop: 60,
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  previewHeaderContent: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.7)',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  previewTitle: {
    color: '#fff',
    fontSize: 20,
    fontWeight: 'bold',
    marginLeft: 12,
  },
  previewSubtitle: {
    color: '#ccc',
    fontSize: 14,
    marginTop: 2,
    marginLeft: 12,
  },
  previewContainer: {
    flex: 1,
    marginVertical: 20,
    marginHorizontal: 20,
    borderRadius: 20,
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  previewImage: {
    width: '100%',
    height: '100%',
    backgroundColor: '#1a1a1a',
  },
  processingOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.8)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  processingCard: {
    borderRadius: 20,
    padding: 24,
    alignItems: 'center',
    ...(Platform.OS === 'web' ? {
      boxShadow: '0 4px 8px rgba(0, 0, 0, 0.3)',
    } : {
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.3,
      shadowRadius: 8,
      elevation: 10,
    }),
  },
  processingText: {
    fontSize: 18,
    fontWeight: '600',
    marginTop: 12,
    textAlign: 'center',
  },
  processingSubtext: {
    fontSize: 14,
    marginTop: 4,
    textAlign: 'center',
  },
  actionButtonsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 30,
    paddingBottom: 50,
  },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    paddingHorizontal: 24,
    borderRadius: 16,
    minWidth: 140,
    gap: 8,
    ...(Platform.OS === 'web' ? {
      boxShadow: '0 2px 4px rgba(0, 0, 0, 0.3)',
    } : {
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.3,
      shadowRadius: 4,
      elevation: 5,
    }),
  },
  retakeButton: {
  },
  uploadButton: {
  },
  actionButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  button: {
    padding: 15,
    borderRadius: 8,
  },
  buttonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  text: {
    color: '#fff',
    fontSize: 18,
  },
  previewActions: {
    position: 'absolute',
    bottom: 40,
    left: 20,
    right: 20,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  previewButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    paddingHorizontal: 24,
    paddingVertical: 16,
    borderRadius: 12,
    gap: 8,
  },
  previewButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
  },
  webControls: {
    position: 'absolute',
    bottom: 40,
    left: 0,
    right: 0,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 20,
  },
  webCaptureButton: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: 'rgba(255, 255, 255, 0.3)',
    borderWidth: 4,
    borderColor: '#fff',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 21,
    ...(Platform.OS === 'web' ? {
      boxShadow: '0 4px 8px rgba(0, 0, 0, 0.3)',
      cursor: 'pointer',
    } : {
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.3,
      shadowRadius: 8,
      elevation: 5,
    }),
  },
  loadingOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: '#000',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 10,
  },
  webOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: 'space-between',
    padding: 20,
    zIndex: 5,
    pointerEvents: 'box-none',
  },
  progressContainer: {
    position: 'absolute',
    top: 100,
    left: 20,
    right: 20,
    alignItems: 'center',
    zIndex: 10,
  },
  progressText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 8,
    backgroundColor: 'rgba(0,0,0,0.6)',
    paddingHorizontal: 16,
    paddingVertical: 6,
    borderRadius: 20,
  },
  progressBar: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
  },
  progressDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: 'rgba(255,255,255,0.3)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.5)',
  },
  progressDotActive: {
    backgroundColor: '#667eea',
    borderColor: '#667eea',
  },
  progressDotCompleted: {
    backgroundColor: '#10b981',
    borderColor: '#10b981',
  },
  skipButton: {
    alignSelf: 'center',
    marginTop: 20,
    marginBottom: 20,
    paddingHorizontal: 24,
    paddingVertical: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
  },
  skipButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
    textAlign: 'center',
  },
});

