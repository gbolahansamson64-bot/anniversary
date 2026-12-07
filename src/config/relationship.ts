/** Personalize these placeholders. This module is only imported by the server page. */
export const relationship = {
  girlfriendName: "My Love",
  yourName: "Your Person",
  startDate: "2022-12-15",
  greeting: "My Love ❤️",
  anniversaryMessage: "Our fourth anniversary is December 15, 2026. Four years of love, laughter, and endless memories—and this is just the beginning... ∞",
  profileImage: "", // Optional image URL; leave blank to use initials.
  notes: [
    { title: "A little reminder", date: "Whenever you need it", body: "You make ordinary days feel like something worth remembering. I am so grateful for you." },
    { title: "My favorite place", date: "Always", body: "Home is less a place and more the feeling I get when I am with you." },
    { title: "For our next chapter", date: "To be continued…", body: "Whatever comes next, I want to discover it beside you. More memories, more laughter, more us." },
  ],
  milestones: [
    { date: "Add your date", title: "The day we met", detail: "A small beginning that became our favorite story." },
    { date: "Add your date", title: "Our beginning", detail: "The moment our little world became ours." },
    { date: "Add a memory", title: "A favorite first", detail: "Add a trip, celebration, or moment you never want to forget." },
    { date: "December 15, 2026", title: "Four years together", detail: "Four years down, forever to go. ∞" },
  ],
  futureDreams: ["A little trip somewhere new", "More slow mornings together", "A home filled with our favorite things"],
} as const;
