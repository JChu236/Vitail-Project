import { CLIENT } from '../config/client';

// Vitail's Terms and Conditions and Privacy Policy: shown in the app (Settings,
// and the sign-up screen) and exported to Markdown for the website with
// `node scripts/export-legal.mjs` (docs/legal/).
//
// Each document has a short `summary` shown first under "Summary". Each section
// shows `paragraphs`, then `bullets`, then `paragraphs2`. A bullet starting
// "Label: …" shows the label in bold.
//
// The business name, contact email, governing state and "last updated" date
// come from src/config/client.js. Have both documents reviewed by someone with
// legal training before launch.
// When the wording changes in a way users should agree to again, bump
// LEGAL_VERSION (accounts record the version they agreed to at sign-up).

export const LEGAL_VERSION = 1;
export const LEGAL_UPDATED = CLIENT.legalUpdated;
const OPERATOR = CLIENT.businessName;
const CONTACT = CLIENT.contactEmail;

export const PRIVACY_POLICY = {
  key: 'privacy',
  title: 'Privacy Policy',
  icon: 'shield-checkmark-outline',
  summary: [
    'We collect your account and dog details, your walks and points, and your location while you use features that need it.',
    'Your data is stored with Google Firebase. We never sell it or use it for ads.',
    'Location runs in the background only during walks, or near a check-in place, with a notification.',
    'Delete your account any time in Settings, and your data is removed.',
  ],
  intro: `This policy explains what personal information ${OPERATOR} ("we", "us") collects through the Vitail app, why, who we share it with, and the choices you have. We handle personal information in line with the Privacy Act 1988 (Cth) and the Australian Privacy Principles.`,
  sections: [
    {
      heading: 'What we collect',
      paragraphs: ['Depending on how you use Vitail, we collect:'],
      bullets: [
        'Account details: your name and email address. Your password is handled by Google Firebase Authentication, and we never see it.',
        "Your dog's details: name, breed, weight, birthday or age, and microchip number. Your dog's photo and your profile photo stay on your phone and aren't uploaded.",
        'Location: while you walk (to measure distance and show your route), to check you in at dog parks, cafes and restaurants, to confirm you are at a venue when you claim a reward, and to show nearby places and local weather.',
        'Activity: your walks (date, start and end time, distance and steps), daily totals and goals, streaks, points earned and spent, place check-ins (which place and when), and reward claims (venue, reward, claim code and times).',
        'Check-ins you send us: vet check-up and council registration reference numbers, and our review of them.',
        "Steps from your phone's motion sensor during a walk, if you allow it.",
        "Technical information our service providers collect to run the app, such as your device's IP address and basic device information.",
      ],
    },
    {
      heading: 'Location, including in the background',
      paragraphs: [
        'Vitail uses your location only for the features above. If you allow location "All the time", Vitail can keep tracking a walk while your phone is locked, and keep a check-in timer running while the app is in the background when you are near a place. On Android a notification is shown whenever this is happening.',
        'We save the distance and times of each walk, and the time you arrive at a check-in place. We do not save the route of your walks to our servers. You can turn location off, or change it from "All the time" to "While using the app", in your phone\'s settings at any time. Some features will then stop working.',
      ],
    },
    {
      heading: 'How we use your information',
      bullets: [
        'To run your account and the app: tracking walks, calculating points, goals and streaks, and showing your history.',
        "To confirm your dog's microchip, vet check-ups and council registrations. We may check the details you give us with a pet registry, vet clinic or council.",
        'To let you claim rewards at partner venues, and to check that points and claims are genuine and stop misuse.',
        'To send you account emails (for example, password resets) and, if you turn them on, reminders on your phone.',
        'To fix problems and improve Vitail.',
      ],
      paragraphs2: ['We do not sell your personal information, and we do not use it for advertising.'],
    },
    {
      heading: 'Who we share it with',
      bullets: [
        "Google Firebase (Google LLC), which stores your account and app data and handles sign-in for us. Your app data, such as your dog's profile, walks, points, check-ins and claims, is stored in Google's Melbourne, Australia data centre. Your login details (email address and password) are handled by Firebase Authentication, which may store and process them outside Australia, including in the United States. Google is bound by its own privacy and security commitments.",
        'Partner venues, when you claim a reward: they see the reward and claim code you show them, not your account details.',
        'Pet registries, vets and councils, when we confirm details you have sent us.',
        'Map and weather providers (OpenFreeMap for map images and Open-Meteo for weather), which receive the area being shown or your approximate location so they can return maps and forecasts. Opening directions takes you to Google Maps, which has its own privacy policy.',
        'Anyone we are required to share with by law.',
      ],
    },
    {
      heading: 'Storage and security',
      paragraphs: [
        'Your data is sent over encrypted connections and stored with Google Firebase. Security rules on our servers limit each account to its own data and check points, check-ins and claims. Some information, such as photos and notification settings, is kept only on your phone.',
        'No system is completely secure, so please use a strong password and keep it to yourself.',
      ],
    },
    {
      heading: 'How long we keep it',
      paragraphs: [
        'We keep your information while you have an account. You can delete your account at any time in Settings → Delete account. This removes your profile, dog details, walks, points, check-ins, place visits, reward claims and microchip record from our servers, and the data Vitail kept on that phone. We may keep information for longer where the law requires it.',
      ],
    },
    {
      heading: 'Accessing and correcting your information',
      paragraphs: [
        `You can see and update most of your information in the app. To ask for a copy of your information, or for something to be corrected, contact us at ${CONTACT}. We will respond within 30 days.`,
      ],
    },
    {
      heading: 'Children',
      paragraphs: [
        'Vitail is not intended for children under 16, and we do not knowingly collect information from them.',
      ],
    },
    {
      heading: 'Complaints',
      paragraphs: [
        `If you have a concern about how we handle your information, contact us at ${CONTACT} and we will try to resolve it. If you are not satisfied with our response, you can complain to the Office of the Australian Information Commissioner (oaic.gov.au).`,
      ],
    },
    {
      heading: 'Changes to this policy',
      paragraphs: [
        'We may update this policy. We will show the date it was last updated, and tell you in the app about important changes.',
      ],
    },
    {
      heading: 'Contact us',
      paragraphs: [`${OPERATOR} · ${CONTACT}`],
    },
  ],
};

export const TERMS = {
  key: 'terms',
  title: 'Terms and Conditions',
  icon: 'document-text-outline',
  summary: [
    'You need to be 16 or older, with one account per person.',
    'Points are for genuine walks and visits, and have no cash value.',
    'Rewards come from partner venues. Points are held when you claim and spent when you swipe.',
    'Faking location or activity can cost you your points or your account.',
  ],
  intro: `These terms apply to your use of the Vitail app, provided by ${OPERATOR} ("we", "us"). By creating an account or using Vitail you agree to them. Please also read our Privacy Policy.`,
  sections: [
    {
      heading: 'Using Vitail',
      bullets: [
        'You must be 16 or older to create an account.',
        'Give accurate details, keep your password safe, and have only one account.',
      ],
    },
    {
      heading: 'Points',
      bullets: [
        'You earn points for genuine walks, daily goals, streaks and check-ins, within the daily limits shown in the app.',
        "Points have no cash value, can't be exchanged for money, and can't be transferred, sold or combined between accounts.",
        'We may correct points that were added by mistake or earned in breach of these terms. We may change how points are earned, with notice in the app.',
      ],
    },
    {
      heading: 'Rewards',
      bullets: [
        'Rewards are offered by independent partner venues and depend on their availability. Venues, rewards and prices can change or end.',
        "To claim a reward you need an account, your dog's microchip ID confirmed, and to be at the venue.",
        'Claiming puts the points on hold. They are spent when you swipe to collect, and released if you cancel the claim before collecting it.',
        'Only swipe to collect once you have received the reward. A venue may refuse a claim code that is invalid, already used or cancelled.',
        'The goods and services are supplied by the venue. Your rights under the Australian Consumer Law for them are with the venue.',
      ],
    },
    {
      heading: 'Check-ins',
      bullets: [
        'Place check-ins must reflect a genuine visit. Vet check-up and council registration references must be real and yours.',
        "We may check any details you send us, and may reject check-ins we can't confirm.",
      ],
    },
    {
      heading: 'Fair use',
      paragraphs: ['You must not:'],
      bullets: [
        'fake your location or activity (for example, with location-spoofing apps or by carrying your phone in a vehicle);',
        'use automation, scripts or more than one account to earn points;',
        'give false information, or misuse claim codes;',
        "try to get around the app's limits or security, or interfere with the service.",
      ],
      paragraphs2: ['If you do, we may remove points or rewards, and suspend or close your account.'],
    },
    {
      heading: 'Walking safely',
      bullets: [
        "You are responsible for your safety and your dog's. Watch where you are going, not your phone.",
        'Follow local laws and signs, including leash rules, off-leash areas and times, and dog beach restrictions.',
        "Look out for heat, hot surfaces and your dog's health.",
        'Place details in the app (such as opening hours and areas) may be out of date, so check local signs.',
      ],
    },
    {
      heading: 'The app',
      paragraphs: [
        "We work to keep Vitail available and accurate, but it may sometimes be unavailable, have errors, or change. Distances and steps depend on your phone's location and sensors, which are not always exact.",
        'Nothing in these terms limits your rights under the Australian Consumer Law. To the extent the law allows, we are not liable for indirect or consequential loss arising from your use of Vitail, and our liability is limited to supplying the service again.',
      ],
    },
    {
      heading: 'Ending your account',
      paragraphs: [
        'You can delete your account at any time in Settings. Your points, check-ins and unclaimed rewards are lost when you do. We may suspend or close accounts that breach these terms.',
      ],
    },
    {
      heading: 'Changes to these terms',
      paragraphs: [
        'We may update these terms. We will tell you in the app about important changes, and may ask you to agree to them again.',
      ],
    },
    {
      heading: 'Governing law',
      paragraphs: [`These terms are governed by the laws of ${CLIENT.governingState}, Australia.`],
    },
    {
      heading: 'Contact us',
      paragraphs: [`${OPERATOR} · ${CONTACT}`],
    },
  ],
};

export const LEGAL_DOCS = { terms: TERMS, privacy: PRIVACY_POLICY };
