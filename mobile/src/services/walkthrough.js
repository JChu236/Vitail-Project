import { POINT_AMOUNTS, STREAK_BONUSES } from './pointsRules';
import { DAILY_CAP_METERS } from './walkMath';
import { CHECKIN_POINTS, PLACE_TYPES } from './places';
import { CLAIM_RADIUS_M } from './rewardDistance';

// The app tour shown once after signing up (and from Settings → App tour).
// Built from the real rules, so the numbers always match what the app awards.
export const WALKTHROUGH_VERSION = 1;

export function walkthroughSlides({ dogName } = {}) {
  const dog = dogName || 'your dog';
  const maxWalkPoints = Math.floor((DAILY_CAP_METERS * 8) / 1000);
  const metersPerPoint = 1000 / 8;
  const [week, month] = STREAK_BONUSES;
  return [
    {
      key: 'welcome',
      icon: 'paw',
      title: `Welcome to Vitail`,
      body: `Every walk with ${dog} earns points you can spend at partner cafes and restaurants. Here's a quick tour.`,
      points: [],
    },
    {
      key: 'walks',
      icon: 'walk',
      title: 'Track your walks',
      body: 'Tap Start Walk on Home. Vitail follows your route on the Map, even with your phone locked.',
      points: [
        { icon: 'footsteps-outline', text: `1 pt for every ${metersPerPoint} m (8 per km)` },
        { icon: 'trophy-outline', text: `Up to ${maxWalkPoints} pts a day (${DAILY_CAP_METERS / 1000} km)` },
        { icon: 'add-circle-outline', text: 'Leftover metres count on your next walk that day' },
      ],
    },
    {
      key: 'goal',
      icon: 'flame',
      title: 'Daily goal and streak',
      body: 'Set a daily goal that suits you and keep your streak going.',
      points: [
        { icon: 'flag-outline', text: `Hit your daily goal: +${POINT_AMOUNTS.daily_goal} pts` },
        { icon: 'flame-outline', text: `${week.days} days in a row: +${week.points} pts bonus` },
        { icon: 'ribbon-outline', text: `${month.days} days in a row: +${month.points} pts bonus` },
        { icon: 'lock-closed-outline', text: 'Once you hit your goal, it stays locked until tomorrow' },
      ],
    },
    {
      key: 'checkins',
      icon: 'location',
      title: 'Check in for bonus points',
      body: `Stay a while at a dog park, cafe or restaurant for +${CHECKIN_POINTS} pts once a day. The timer starts by itself when you arrive.`,
      points: [
        { icon: PLACE_TYPES.dog_park.icon, text: `Dog parks and beaches: ${PLACE_TYPES.dog_park.minutes} min` },
        {
          icon: PLACE_TYPES.cafe.icon,
          text: `Cafes: ${PLACE_TYPES.cafe.minutes} min · Restaurants: ${PLACE_TYPES.restaurant.minutes} min`,
        },
        {
          icon: 'medkit-outline',
          text: `Vet check-up +${POINT_AMOUNTS.vet_check} · Council registration +${POINT_AMOUNTS.council_registration}`,
        },
      ],
    },
    {
      key: 'rewards',
      icon: 'gift',
      title: 'Spend your points',
      body: `Choose a partner venue and claim a reward when you're there (within ${CLAIM_RADIUS_M} m). Show the claim code to staff, then swipe to collect.`,
      points: [
        { icon: 'pause-circle-outline', text: 'Points are held until you swipe, and you can cancel to get them back' },
        {
          icon: 'hardware-chip-outline',
          text: `Rewards unlock once ${dog}'s microchip ID is confirmed (add it in the dog profile)`,
        },
      ],
    },
    {
      key: 'history',
      icon: 'time',
      title: 'Everything in History',
      body: 'See your walks, bonuses, check-ins and reward claims, newest first.',
      points: [
        { icon: 'funnel-outline', text: 'Filter by date and points' },
        { icon: 'receipt-outline', text: 'Unclaimed rewards are kept in one place' },
      ],
    },
    {
      key: 'ready',
      icon: 'checkmark',
      title: "You're all set!",
      body: `Allow location so Vitail can track walks and check-ins. You can replay this tour any time in Settings.`,
      points: [],
    },
  ];
}
