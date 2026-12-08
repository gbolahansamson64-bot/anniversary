/**
 * Everything inside the "Little reminder" box. Edit the words freely.
 * Keep each line short and sweet, and only promise things you can really do.
 */

/** "For today": one is shown at a time; she can tap for another. */
export const dailyNotes: readonly string[] = [
  "Drink some water, my love. I love you.",
  "You're doing better than you think.",
  "Have you eaten today? Please do. I care about you more than you know.",
  "Take a deep breath. I'm so proud of you.",
  "Whatever today looks like, I'm in your corner.",
  "Roll your shoulders back, unclench your jaw and smile a little. That one's from me.",
  "You don't have to be strong all day. Rest is allowed.",
  "I'm thinking about you right now. Yes, right now.",
  "Be gentle with yourself today. You'd do the same for me.",
  "Your effort counts, even on the days it feels invisible.",
  "If today feels heavy, put one thing down. It will keep until tomorrow, and so will I.",
  "You are loved. Not for what you do, but for who you are.",
  "Proud of you. Just in case nobody said it today.",
  "A small reminder: you have gotten through every hard day so far.",
  "Step outside for five minutes and breathe. Then come and tell me about it.",
  "I prayed for you today. I always do.",
  "You make my world softer. Don't forget that.",
  "Wear the thing that makes you feel beautiful today, not that you need it.",
  "Message me when you can. No pressure, I just love hearing from you.",
  "Sleep early tonight if you can. Dream something lovely.",
];

/** Love coupons: she taps "Redeem" and it is marked as used on her phone. Keep each id unique and never change it. */
export const coupons: readonly { id: string; title: string; detail: string }[] = [
  { id: "movie-night", title: "One movie night", detail: "Over a video call. You pick the movie." },
  { id: "long-call", title: "One long call", detail: "As long as you want, nothing else on my mind." },
  { id: "goodnight-call", title: "One goodnight call", detail: "I'll stay on until you fall asleep." },
  { id: "song", title: "One song for you", detail: "Chosen and dedicated by me." },
  { id: "good-morning", title: "One extra-special good morning", detail: "Made just for you." },
  { id: "hug", title: "One big hug, on demand", detail: "Delivered the day I'm finally next to you." },
  { id: "dinner", title: "One dinner on me", detail: "The day we finally meet." },
  { id: "no-questions", title: "One \"I need you\" call", detail: "No questions asked. I'll just be there." },
];

/** "Promises": a short list of promises from you. */
export const promises: readonly string[] = [
  "I will always pick up when you call, or call you back as soon as I can.",
  "I will choose understanding over pride.",
  "I will keep praying for you, every day.",
  "I will show up for you on the hard days, not just the easy ones.",
  "I will keep making you laugh.",
  "I will be honest with you, even when it's hard.",
  "I will keep choosing us, every single day.",
  "I promise that one day, the distance ends.",
];