import React, { useEffect, useState, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  Platform,
  Image,
  Linking,
} from 'react-native';
import { useAuth } from '../lib/auth/context';
import { supabase } from '../lib/supabase/client';
import { ShoppingBag, Sparkles } from 'lucide-react-native';
import { useColorScheme } from 'react-native';
import { LightTheme, DarkTheme } from '../lib/theme';
import { useResponsive } from '../utils/useResponsive';
import { responsiveBorderRadius } from '../utils/responsiveStyles';
import { PremiumCard } from '../components/ui/PremiumCard';
import { GlassView } from '../components/ui/GlassView';
import { HapticButton } from '../components/ui/HapticButton';
import { MotiView } from 'moti';

type Product = {
  id: string;
  name: string;
  category: string;
  description: string | null;
  affiliate_link: string;
  image_url: string | null;
};

export default function ProductsScreen({ navigation }: any) {
  const { user } = useAuth();
  const { scaling, insets } = useResponsive();
  const colorScheme = useColorScheme();
  const theme = colorScheme === 'dark' ? DarkTheme : LightTheme;
  const [products, setProducts] = useState<Product[]>([]);
  const [contextualProducts, setContextualProducts] = useState<Product[]>([]);
  const [recommendedProductIds, setRecommendedProductIds] = useState<Set<string>>(new Set());
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const categories = [
    { value: 'toothbrush_manual', label: 'Manual' },
    { value: 'toothbrush_electric', label: 'Electric' },
    { value: 'toothpaste_whitening', label: 'Whitening' },
    { value: 'toothpaste_sensitivity', label: 'Sensitivity' },
    { value: 'floss', label: 'Floss' },
    { value: 'mouthwash', label: 'Mouthwash' },
  ];

  useEffect(() => {
    if (user) {
      loadProducts();
      loadContextualRecommendations();
      loadRecommendedProductIds();
    }
  }, [user, selectedCategory]);

  const loadRecommendedProductIds = async () => {
    if (!user) return;

    try {
      const { data: profile } = await supabase
        .from('profiles')
        .select('goals, sensitivity_concerns, toothpaste_preferences, toothbrush_type, brushing_frequency, flossing_frequency, mouthwash_usage')
        .eq('id', user.id)
        .single();

      if (!profile) return;

      const triggers: string[] = [];
      if (profile.goals?.includes('whiter_teeth')) triggers.push('whitening');
      if (profile.sensitivity_concerns?.includes('sensitive_teeth')) triggers.push('sensitivity');
      if (profile.toothbrush_type === 'electric') triggers.push('electric');
      if (profile.brushing_frequency === '1x_per_day') triggers.push('improvement');
      if (!profile.flossing_frequency || profile.flossing_frequency === 'never' || profile.flossing_frequency === 'rarely') {
        triggers.push('improvement');
      }
      if (!profile.mouthwash_usage) {
        triggers.push('improvement');
      }

      if (triggers.length > 0) {
        const { data: recommendedProducts } = await supabase
          .from('product_recommendations')
          .select('id')
          .eq('is_active', true)
          .contains('recommendation_triggers', triggers);

        if (recommendedProducts) {
          setRecommendedProductIds(new Set(recommendedProducts.map(p => p.id)));
        }
      }
    } catch (error) {
      console.error('Error loading recommended product IDs:', error);
    }
  };

  const loadProducts = async () => {
    if (!user) return;

    try {
      let query = supabase
        .from('product_recommendations')
        .select('*')
        .eq('is_active', true)
        .order('name', { ascending: true });

      if (selectedCategory) {
        query = query.eq('category', selectedCategory);
      }

      const { data } = await query;

      if (data) {
        setProducts(data);
      }
    } catch (error) {
      console.error('Error loading products:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadContextualRecommendations = async () => {
    if (!user) return;

    try {
      const { data: profile } = await supabase
        .from('profiles')
        .select('goals, sensitivity_concerns, toothpaste_preferences, toothbrush_type')
        .eq('id', user.id)
        .single();

      if (!profile) return;

      const triggers: string[] = [];
      if (profile.goals?.includes('whiter_teeth')) triggers.push('whitening');
      if (profile.sensitivity_concerns?.includes('sensitive_teeth')) triggers.push('sensitivity');
      if (profile.toothbrush_type === 'electric') triggers.push('electric');

      if (triggers.length > 0) {
        const { data } = await supabase
          .from('product_recommendations')
          .select('*')
          .eq('is_active', true)
          .contains('recommendation_triggers', triggers)
          .limit(3);

        if (data) {
          setContextualProducts(data);
        }
      }
    } catch (error) {
      console.error('Error loading contextual recommendations:', error);
    }
  };

  const handleProductClick = async (product: Product) => {
    if (product.affiliate_link) {
      await Linking.openURL(product.affiliate_link);
      // Track click
      await supabase.from('user_product_views').upsert({
        user_id: user?.id,
        product_id: product.id,
        clicked: true,
        viewed_at: new Date().toISOString(),
      });
    }
  };

  // Guard against undefined scaling during initial render
  if (!scaling) {
    return null;
  }

  const styles = useMemo(() => {
    const rs = scaling.scale;
    const rvs = scaling.verticalScale;
    const rms = scaling.moderateScale;
    
    return StyleSheet.create({
      container: {
        flex: 1,
      },
      centerContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
      },
      content: {
        padding: rs(20),
      },
      title: {
        fontSize: rms(28),
        fontWeight: '700',
        marginBottom: rvs(8),
      },
      subtitle: {
        fontSize: rms(16),
        marginBottom: rvs(24),
      },
      recommendedSection: {
        borderRadius: responsiveBorderRadius(16),
        padding: rs(16),
        marginBottom: rvs(24),
      },
      recommendedHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: rvs(12),
        gap: rs(8),
      },
      recommendedTitle: {
        fontSize: rms(18),
        fontWeight: '600',
      },
      categoryScroll: {
        marginBottom: rvs(24),
      },
      categoryButton: {
        marginRight: rs(8),
      },
      categoryButtonText: {
        fontSize: rms(14),
        fontWeight: '500',
      },
      productsList: {
        gap: rvs(16),
      },
      productCard: {
        width: rs(140),
        borderRadius: responsiveBorderRadius(12),
        padding: rvs(12),
        marginRight: rs(12),
      },
      productCardLarge: {
        flexDirection: 'row',
        borderRadius: responsiveBorderRadius(16),
        padding: rs(16),
        marginBottom: rvs(16),
        ...(Platform.OS === 'web'
          ? { boxShadow: '0 2px 4px rgba(0, 0, 0, 0.1)' }
          : {
              shadowColor: '#000',
              shadowOffset: { width: 0, height: rvs(2) },
              shadowOpacity: 0.1,
              shadowRadius: rvs(4),
              elevation: 3,
            }),
      },
      productImage: {
        width: rs(120),
        height: rvs(120),
        borderRadius: responsiveBorderRadius(8),
        marginBottom: rvs(8),
        backgroundColor: '#f0f0f0',
      },
      productImageLarge: {
        width: rs(80),
        height: rvs(80),
        borderRadius: responsiveBorderRadius(8),
        marginRight: rs(16),
        backgroundColor: '#f0f0f0',
      },
      productImagePlaceholder: {
        width: rs(80),
        height: rvs(80),
        borderRadius: responsiveBorderRadius(8),
        justifyContent: 'center',
        alignItems: 'center',
      },
      productInfo: {
        flex: 1,
      },
      productName: {
        fontSize: rms(14),
        fontWeight: '600',
        marginBottom: rvs(4),
      },
      productNameLarge: {
        fontSize: rms(16),
        fontWeight: '600',
        marginBottom: rvs(4),
      },
      productDesc: {
        fontSize: rms(13),
        marginBottom: rvs(8),
      },
      productCategory: {
        fontSize: rms(12),
        fontWeight: '500',
      },
      emptyText: {
        textAlign: 'center',
        padding: rs(40),
        fontSize: rms(16),
      },
      disclaimer: {
        borderRadius: responsiveBorderRadius(12),
        padding: rs(16),
        marginTop: rvs(24),
      },
      disclaimerText: {
        fontSize: rms(12),
        lineHeight: rms(18),
      },
      disclaimerBold: {
        fontWeight: '600',
      },
      recommendedBadge: {
        position: 'absolute',
        top: rvs(8),
        right: rs(8),
        backgroundColor: '#764ba2',
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: rs(8),
        paddingVertical: rvs(4),
        borderRadius: responsiveBorderRadius(12),
        zIndex: 10,
        ...(Platform.OS === 'web'
          ? { boxShadow: '0 2px 4px rgba(0, 0, 0, 0.2)' }
          : {
              shadowColor: '#000',
              shadowOffset: { width: 0, height: rvs(2) },
              shadowOpacity: 0.3,
              shadowRadius: rvs(4),
              elevation: 5,
            }),
      },
      recommendedBadgeText: {
        color: '#fff',
        fontSize: rms(10),
        fontWeight: '600',
        marginLeft: rs(4),
      },
    });
  }, [scaling, insets.top, insets.bottom]);

  if (loading) {
    return (
      <View style={[styles.centerContainer, { backgroundColor: theme.colors.background }]}>
        <ActivityIndicator size="large" color={theme.colors.primary} />
      </View>
    );
  }

  // Create scaling shortcuts for use in JSX (scaling is already guarded above)
  const rs = scaling.scale;
  const rvs = scaling.verticalScale;
  const rms = scaling.moderateScale;

  return (
    <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
      {/* Glass Header */}
      <GlassView
        intensity={Platform.OS === 'ios' ? 80 : 0}
        style={{
          paddingTop: insets.top + rvs(20),
          paddingBottom: rvs(20),
          paddingHorizontal: rs(20),
          borderBottomWidth: 1,
          borderBottomColor: theme.colors.border + '40',
        }}
      >
        <MotiView
          from={{ opacity: 0, translateY: -10 }}
          animate={{ opacity: 1, translateY: 0 }}
          transition={{ type: 'timing', duration: 500 }}
        >
          <Text style={[styles.title, { color: theme.colors.text }]}>Product Recommendations</Text>
          <Text style={[styles.subtitle, { color: theme.colors.textSecondary }]}>
            Discover products to improve your oral hygiene
          </Text>
        </MotiView>
      </GlassView>

      <ScrollView 
        style={styles.container}
        contentContainerStyle={{ paddingBottom: insets.bottom + rvs(20), paddingTop: rvs(20) }}
      >
        <View style={styles.content}>
        {/* Contextual Recommendations */}
        {contextualProducts.length > 0 && (
          <MotiView
            from={{ opacity: 0, translateY: 20 }}
            animate={{ opacity: 1, translateY: 0 }}
            transition={{ type: 'timing', duration: 500 }}
          >
            <PremiumCard
              variant="default"
              gradientColors={theme.gradients.primary}
              style={{ marginBottom: rvs(24) }}
            >
              <View style={styles.recommendedHeader}>
                <Sparkles size={20} color="#fff" />
                <Text style={[styles.recommendedTitle, { color: '#fff' }]}>Recommended for You</Text>
              </View>
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                {contextualProducts.map((product, index) => (
                  <MotiView
                    key={product.id}
                    from={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ type: 'spring', delay: index * 100 }}
                  >
                    <PremiumCard
                      variant="default"
                      onPress={() => handleProductClick(product)}
                      style={[styles.productCard, { backgroundColor: theme.colors.card }]}
                      activeScale={0.95}
                    >
                      {product.image_url ? (
                        <Image source={{ uri: product.image_url }} style={styles.productImage} />
                      ) : (
                        <View style={[styles.productImagePlaceholder, { backgroundColor: theme.colors.background }]}>
                          <ShoppingBag size={32} color={theme.colors.textSecondary} />
                        </View>
                      )}
                      <Text style={[styles.productName, { color: theme.colors.text }]} numberOfLines={2}>
                        {product.name}
                      </Text>
                    </PremiumCard>
                  </MotiView>
                ))}
              </ScrollView>
            </PremiumCard>
          </MotiView>
        )}

        {/* Category Filter */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.categoryScroll}>
          <HapticButton
            title="All"
            variant={selectedCategory === null ? 'primary' : 'secondary'}
            size="sm"
            onPress={() => setSelectedCategory(null)}
            gradientColors={selectedCategory === null ? theme.gradients.primary : undefined}
            style={styles.categoryButton}
          />
          {categories.map((cat) => (
            <HapticButton
              key={cat.value}
              title={cat.label}
              variant={selectedCategory === cat.value ? 'primary' : 'secondary'}
              size="sm"
              onPress={() => setSelectedCategory(cat.value)}
              gradientColors={selectedCategory === cat.value ? theme.gradients.primary : undefined}
              style={styles.categoryButton}
            />
          ))}
        </ScrollView>

        {/* Products List */}
        <View style={styles.productsList}>
          {products.map((product, index) => {
            const isRecommended = recommendedProductIds.has(product.id);
            return (
              <MotiView
                key={product.id}
                from={{ opacity: 0, translateY: 20 }}
                animate={{ opacity: 1, translateY: 0 }}
                transition={{ type: 'timing', duration: 400, delay: index * 50 }}
              >
                <PremiumCard
                  variant="default"
                  onPress={() => handleProductClick(product)}
                  style={[styles.productCardLarge]}
                  activeScale={0.98}
                >
                  {isRecommended && (
                    <PremiumCard
                      variant="default"
                      style={styles.recommendedBadge}
                      gradientColors={theme.gradients.primary}
                    >
                      <Sparkles size={12} color="#fff" />
                      <Text style={styles.recommendedBadgeText}>Recommended</Text>
                    </PremiumCard>
                  )}
                  {product.image_url ? (
                    <Image source={{ uri: product.image_url }} style={styles.productImageLarge} />
                  ) : (
                    <View style={[styles.productImagePlaceholder, { backgroundColor: theme.colors.background }]}>
                      <ShoppingBag size={40} color={theme.colors.textSecondary} />
                    </View>
                  )}
                  <View style={styles.productInfo}>
                    <Text style={[styles.productNameLarge, { color: theme.colors.text }]}>{product.name}</Text>
                    {product.description && (
                      <Text style={[styles.productDesc, { color: theme.colors.textSecondary }]} numberOfLines={2}>
                        {product.description}
                      </Text>
                    )}
                    <Text style={[styles.productCategory, { color: theme.colors.primary }]}>
                      {categories.find((c) => c.value === product.category)?.label || product.category}
                    </Text>
                  </View>
                </PremiumCard>
              </MotiView>
            );
          })}
        </View>

        {products.length === 0 && (
          <PremiumCard variant="default" style={{ alignItems: 'center', padding: rs(40) }}>
            <Text style={[styles.emptyText, { color: theme.colors.textSecondary }]}>
              No products available in this category
            </Text>
          </PremiumCard>
        )}

        <MotiView
          from={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ type: 'timing', duration: 500, delay: 300 }}
        >
          <PremiumCard variant="outline" style={styles.disclaimer}>
            <Text style={[styles.disclaimerText, { color: theme.colors.textSecondary }]}>
              <Text style={styles.disclaimerBold}>Affiliate Disclosure:</Text> Some product links are affiliate links.
              We may earn a commission if you make a purchase.
            </Text>
          </PremiumCard>
        </MotiView>
      </View>
    </ScrollView>
    </View>
  );
}
