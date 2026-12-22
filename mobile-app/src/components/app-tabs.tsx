import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  PanResponder,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter, useSegments, type Href, type RelativePathString } from 'expo-router';
import {
  TabList,
  TabSlot,
  TabTrigger,
  Tabs,
} from 'expo-router/ui';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const TAB_NAMES = ['home', 'explore', 'chats'] as const;
const TAB_PATHS: Href[] = ['/home', '/explore', '/chats'];
const NAVY = '#0A1122';
const LIME = '#C4F163';
const MUTED = '#7E8795';
const TAB_BAR_HEIGHT = 72;
const TAB_BAR_HORIZONTAL_PADDING = 10;
const ACTIVE_BUBBLE_SIZE = 46;

type TabName = (typeof TAB_NAMES)[number];
type IconName = React.ComponentProps<typeof Ionicons>['name'];

function TabContent({
  icon,
  selectedIcon,
  label,
  selected,
}: {
  icon: IconName;
  selectedIcon: IconName;
  label: string;
  selected: boolean;
}) {
  return (
    <>
      <View
        style={styles.iconContainer}
      >
        <Ionicons
          name={selected ? selectedIcon : icon}
          size={21}
          color={selected ? NAVY : MUTED}
        />
      </View>
      <Text style={[styles.tabLabel, selected && styles.selectedTabLabel]}>
        {label}
      </Text>
    </>
  );
}

export default function AppTabs() {
  const router = useRouter();
  const segments = useSegments();
  const insets = useSafeAreaInsets();
  const selectedTab = segments.find((segment) =>
    TAB_NAMES.includes(segment as TabName),
  ) as TabName | undefined;
  const selectedIndex = selectedTab ? TAB_NAMES.indexOf(selectedTab) : -1;
  const bottomInset = Math.max(insets.bottom, 8);
  const [tabBarWidth, setTabBarWidth] = useState(0);
  const bubblePosition = useRef(new Animated.Value(0)).current;
  const bubbleScale = useRef(new Animated.Value(1)).current;
  const hasPlacedBubble = useRef(false);

  useEffect(() => {
    if (selectedIndex < 0 || tabBarWidth === 0) return;

    const tabWidth =
      (tabBarWidth -
        TAB_BAR_HORIZONTAL_PADDING * 2 -
        insets.left -
        insets.right) /
      TAB_NAMES.length;
    const targetX =
      TAB_BAR_HORIZONTAL_PADDING +
      insets.left +
      selectedIndex * tabWidth +
      (tabWidth - ACTIVE_BUBBLE_SIZE) / 2;

    if (!hasPlacedBubble.current) {
      bubblePosition.setValue(targetX);
      hasPlacedBubble.current = true;
      return;
    }

    const animation = Animated.parallel([
      Animated.spring(bubblePosition, {
        toValue: targetX,
        bounciness: 12,
        speed: 15,
        useNativeDriver: true,
      }),
      Animated.sequence([
        Animated.timing(bubbleScale, {
          toValue: 0.82,
          duration: 80,
          useNativeDriver: true,
        }),
        Animated.spring(bubbleScale, {
          toValue: 1,
          bounciness: 14,
          speed: 16,
          useNativeDriver: true,
        }),
      ]),
    ]);

    animation.start();
    return () => animation.stop();
  }, [
    bubblePosition,
    bubbleScale,
    insets.left,
    insets.right,
    selectedIndex,
    tabBarWidth,
  ]);

  const swipeResponder = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_event, { dx, dy }) =>
          Math.abs(dx) > 30 && Math.abs(dx) > Math.abs(dy) * 1.4,
        onPanResponderRelease: (_event, { dx, dy }) => {
          if (
            selectedIndex < 0 ||
            Math.abs(dx) < 60 ||
            Math.abs(dx) <= Math.abs(dy) * 1.4
          ) {
            return;
          }

          const nextIndex = selectedIndex + (dx < 0 ? 1 : -1);
          const nextPath = TAB_PATHS[nextIndex];
          if (nextPath) router.navigate(nextPath);
        },
        onPanResponderTerminationRequest: () => true,
        onShouldBlockNativeResponder: () => false,
      }),
    [router, selectedIndex],
  );

  return (
    <Tabs style={styles.container}>
      <View
        style={[
          styles.tabContent,
          { paddingBottom: TAB_BAR_HEIGHT + 8 + bottomInset },
        ]}
        {...swipeResponder.panHandlers}
      >
        <TabSlot style={styles.tabSlot} />
      </View>

      <TabList
        onLayout={({ nativeEvent }) =>
          setTabBarWidth(nativeEvent.layout.width)
        }
        style={[
          styles.tabList,
          {
            height: TAB_BAR_HEIGHT + bottomInset,
            paddingBottom: bottomInset,
          },
        ]}
      >
        <Animated.View
          pointerEvents="none"
          style={[
            styles.activeBubble,
            {
              transform: [
                { translateX: bubblePosition },
                { scale: bubbleScale },
              ],
            },
          ]}
        />
        <TabTrigger
          name="home"
          href="/home"
          accessibilityRole="button"
          accessibilityLabel="Home"
          accessibilityState={{ selected: selectedTab === 'home' }}
          style={({ pressed }) => [
            styles.tabButton,
            pressed && styles.pressed,
          ]}
        >
          <TabContent
            icon="home-outline"
            selectedIcon="home"
            label="Home"
            selected={selectedTab === 'home'}
          />
        </TabTrigger>
        <TabTrigger
          name="explore"
          href="/explore"
          accessibilityRole="button"
          accessibilityLabel="Explore"
          accessibilityState={{ selected: selectedTab === 'explore' }}
          style={({ pressed }) => [
            styles.tabButton,
            pressed && styles.pressed,
          ]}
        >
          <TabContent
            icon="compass-outline"
            selectedIcon="compass"
            label="Explore"
            selected={selectedTab === 'explore'}
          />
        </TabTrigger>
        <TabTrigger
          name="chats"
          href={'/chats' as RelativePathString}
          accessibilityRole="button"
          accessibilityLabel="Chats"
          accessibilityState={{ selected: selectedTab === 'chats' }}
          style={({ pressed }) => [
            styles.tabButton,
            pressed && styles.pressed,
          ]}
        >
          <TabContent
            icon="chatbubbles-outline"
            selectedIcon="chatbubbles"
            label="Chats"
            selected={selectedTab === 'chats'}
          />
        </TabTrigger>
      </TabList>
    </Tabs>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  tabContent: {
    flex: 1,
  },
  tabSlot: {
    flex: 1,
  },
  tabList: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: 'stretch',
    paddingHorizontal: TAB_BAR_HORIZONTAL_PADDING,
    paddingTop: 5,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#E8EBF0',
    backgroundColor: '#FFFFFF',
    zIndex: 10,
    elevation: 12,
    shadowColor: NAVY,
    shadowOffset: { width: 0, height: -3 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
  },
  activeBubble: {
    position: 'absolute',
    top: 8,
    left: 0,
    width: ACTIVE_BUBBLE_SIZE,
    height: ACTIVE_BUBBLE_SIZE,
    borderRadius: ACTIVE_BUBBLE_SIZE / 2,
    backgroundColor: LIME,
  },
  tabButton: {
    flex: 1,
    minWidth: 0,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  iconContainer: {
    width: ACTIVE_BUBBLE_SIZE,
    height: ACTIVE_BUBBLE_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: ACTIVE_BUBBLE_SIZE / 2,
  },
  tabLabel: {
    color: MUTED,
    fontSize: 12,
    fontWeight: '600',
  },
  selectedTabLabel: {
    color: NAVY,
    fontWeight: '700',
  },
  pressed: {
    opacity: 0.8,
  },
});
