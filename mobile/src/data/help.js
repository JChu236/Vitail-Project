import { POINT_AMOUNTS, STREAK_BONUSES } from '../services/pointsRules';
import { AUTO_END_KMH, DAILY_CAP_METERS } from '../services/walkMath';
import { CHECKIN_POINTS, PLACE_TYPES } from '../services/places';
import { CLAIM_RADIUS_M } from '../services/rewardDistance';
import { CHECKIN_TYPES } from '../services/vetCouncilCheckins';
import { CLIENT } from '../config/client';

// Help & FAQ, shown in the app (Settings → Help & FAQ). Built from the real
// rules, so the numbers always match what the app does.
export const HELP_CONTACT = CLIENT.contactEmail;

export function helpTopics() {
  const [week, month] = STREAK_BONUSES;
  const maxWalkPoints = Math.floor((DAILY_CAP_METERS * 8) / 1000);
  const vet = CHECKIN_TYPES.vet_check;
  const council = CHECKIN_TYPES.council_registration;
  return [
    {
      title: 'Getting started',
      icon: 'paw-outline',
      questions: [
        {
          q: 'What is Vitail?',
          a: 'Vitail rewards you for walking your dog. Walks, daily goals, streaks and check-ins earn points, which you can spend on rewards at partner cafes and restaurants.',
        },
        {
          q: 'How do I see the app tour again?',
          a: 'Go to Settings → App tour.',
        },
      ],
    },
    {
      title: 'Walks and points',
      icon: 'walk-outline',
      questions: [
        {
          q: 'How do I earn points for walking?',
          a: `Tap Start Walk on Home. You get 1 point for every ${1000 / 8} m you walk (8 per km), up to ${maxWalkPoints} points a day (${DAILY_CAP_METERS / 1000} km). Points count across all your walks that day, so metres left over from one walk count towards the next point on your next walk. The count starts again at midnight.`,
        },
        {
          q: "Why won't my walk start, or why is my distance lower than expected?",
          a: 'A walk starts once your phone has an accurate GPS reading, so it can track the first part properly. During a walk, readings that are inaccurate or jump too far are left out, so distance can be a little lower than your real walk. It works best outdoors with location set to precise.',
        },
        {
          q: 'Why did my walk end by itself?',
          a: `If you move faster than ${AUTO_END_KMH} km/h (for example, in a car or on a bike), Vitail ends the walk and saves it up to that point.`,
        },
        {
          q: 'Does tracking work with my phone locked?',
          a: 'Yes, if you allow location "All the time". Vitail keeps tracking your walk with the phone locked, and Android shows a "Walk in progress" notification. If you only allow location while using the app, keep Vitail open during your walk.',
        },
      ],
    },
    {
      title: 'Daily goal and streak',
      icon: 'flame-outline',
      questions: [
        {
          q: 'How does the daily goal work?',
          a: `Vitail suggests a goal from your dog's breed, age and weight (with extra advice for puppies, older dogs, flat-faced breeds and the summer heat), and you can change it on Home with the pencil button. Reaching it earns +${POINT_AMOUNTS.daily_goal} pts once a day. Once you've hit it, the goal is locked until tomorrow, so it can't be changed after it's been met.`,
        },
        {
          q: 'How do streaks work?',
          a: `Your streak is the number of days in a row you've met your daily goal. Reaching ${week.days} days earns a +${week.points} pts bonus, and ${month.days} days earns +${month.points} pts. Each bonus is given once per account.`,
        },
      ],
    },
    {
      title: 'Check-ins',
      icon: 'location-outline',
      questions: [
        {
          q: 'How do dog park, cafe and restaurant check-ins work?',
          a: `Go to a place on the Check in page (from Home). Once you're there, a timer starts by itself. Stay ${PLACE_TYPES.dog_park.minutes} min at a dog park or dog beach, ${PLACE_TYPES.cafe.minutes} min at a cafe or ${PLACE_TYPES.restaurant.minutes} min at a restaurant, then open the place and tap Check in for +${CHECKIN_POINTS} pts. You can check in once a day, at any one place.`,
        },
        {
          q: 'How close do I need to be?',
          a: `Within ${PLACE_TYPES.cafe.radius} m of a cafe or restaurant, or inside a dog park or on a dog beach (each one's area matches its size). If you're too far away, the place shows how far you are.`,
        },
        {
          q: 'Does the timer keep going if I switch apps?',
          a: 'Yes, if you allow location "All the time" (the Check in page has a Turn on button). Android shows a "Check-in timer on" notification while it runs. If you swipe Vitail away, the timer stops.',
        },
        {
          q: "Why can't I check in?",
          a: "Check the place's page: it might be closed, you may not have stayed long enough yet, your location may not be precise enough, or you may have already checked in somewhere today.",
        },
        {
          q: 'How do vet check-up and council registration points work?',
          a: `Send the reference number from your vet's invoice or your council registration from the Check in page. We confirm it, then the points are added: +${vet.points} pts for a vet check-up (${vet.limit.toLowerCase()}, at least 60 days apart) and +${council.points} pts for council registration (${council.limit.toLowerCase()}). History shows when it was approved, and the Check in page shows when you can claim again.`,
        },
      ],
    },
    {
      title: 'Rewards',
      icon: 'gift-outline',
      questions: [
        {
          q: 'How do I claim a reward?',
          a: `Tap Redeem on Home and choose a partner venue. When you're at the venue (within ${CLAIM_RADIUS_M} m), tap Claim on the reward you want. Show the claim code to staff, then swipe to collect once you've received it.`,
        },
        {
          q: 'Why are rewards locked?',
          a: "Rewards unlock once your dog's microchip ID is confirmed. Add it in your dog's profile (tap the photo at the top of any page). We check it, usually against a pet registry, and rewards unlock when it's confirmed.",
        },
        {
          q: 'When do my points come off?',
          a: "When you claim, the points are put on hold, so they can't be used for anything else. They come off your balance when you swipe to collect. If you change your mind, open the claim (History → Unclaimed) and tap Cancel claim to get them back.",
        },
        {
          q: 'Do points expire or have a cash value?',
          a: "Points have no cash value and can't be transferred. See the Terms and Conditions for details.",
        },
      ],
    },
    {
      title: 'Account and privacy',
      icon: 'person-circle-outline',
      questions: [
        {
          q: "How do I change my name or my dog's details?",
          a: "Tap your profile in Settings to change your name, or tap your dog's photo at the top of any page to edit their details.",
        },
        {
          q: 'I forgot my password',
          a: "On the log in screen, tap Forgot password? and we'll email you a link to choose a new one. Check your spam folder if it doesn't arrive.",
        },
        {
          q: 'How do I delete my account?',
          a: 'Go to Settings → Delete account. This permanently removes your account and everything saved for it, including walks, points and claims.',
        },
        {
          q: 'What do you do with my location?',
          a: "Location is used to track walks, check you in at places and confirm you're at a venue when you claim a reward. See the Privacy Policy for everything we collect and why.",
        },
      ],
    },
  ];
}
