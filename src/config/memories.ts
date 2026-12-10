/**
 * OUR MEMORIES: the pictures and videos shown on the Memories page.
 *
 * HOW TO ADD A NEW ONE
 *  1. Upload the file in Cloudinary (Media Library).
 *  2. Copy its URL (it starts with https://res.cloudinary.com/xy9gqdsv/...).
 *  3. Paste a new line at the end of the list below, with the next number as its id.
 *
 *  type      "image" for pictures, "video" for videos (a video URL contains /video/upload/)
 *  src       the Cloudinary URL
 *  caption   optional, shown under the picture when she opens it
 *  date      optional, for example "December 2022"
 *  thumbnail optional, your own cover image for a video (a still frame is made automatically if you leave it out)
 *
 * The page shows them in the order listed here. Use only public Cloudinary links; never put API keys in this file.
 */
export type Memory = {
  id: number;
  type: "image" | "video";
  src: string;
  caption?: string;
  date?: string;
  thumbnail?: string;
};

export const memories: readonly Memory[] = [
  { id: 1, type: "video", src: "https://res.cloudinary.com/xy9gqdsv/video/upload/v1796721490/WhatsApp_Video_2026-12-08_at_10.17.22_AM.mp4", caption: "Third Anniversary❤️", date: "12/15/2025" },
  { id: 57, type: "video", src: "https://res.cloudinary.com/xy9gqdsv/video/upload/v1796904088/WhatsApp_Video_2026-12-10_at_1.01.13_PM.mp4", caption: "❤️❤️❤️", date: "" },
  { id: 2, type: "image", src: "https://res.cloudinary.com/xy9gqdsv/image/upload/v1796721284/e9822322-b306-4c52-bf4d-d675aac17b65.jpg", caption: "15 years❤️", date: "07/27/2023" },
  { id: 3, type: "video", src: "https://res.cloudinary.com/xy9gqdsv/video/upload/v1796721278/WhatsApp_Video_2026-12-07_at_8.49.44_PM.mp4", caption: "Awnnnn❤️", date: "" },
  { id: 4, type: "image", src: "https://res.cloudinary.com/xy9gqdsv/image/upload/v1796721270/6ab0a5d0-3233-45f1-acd6-a4a5e096300b.jpg", caption: "My favorite view ❤️", date: "" },
  { id: 5, type: "image", src: "https://res.cloudinary.com/xy9gqdsv/image/upload/v1796721263/d3df15c0-52f9-4c5a-98f5-fa23fa3e507f.jpg", caption: "my baby graduation 😍", date: "" },
  { id: 6, type: "image", src: "https://res.cloudinary.com/xy9gqdsv/image/upload/v1796721233/064ef5d9-1347-46c8-9a88-b08ab3126b37.jpg", caption: "Forever my pretty girl 💗", date: "" },
  { id: 7, type: "image", src: "https://res.cloudinary.com/xy9gqdsv/image/upload/v1796721229/63699e0a-194f-40fc-bb1e-7418a7499cc6.jpg", caption: "preety 😂😂😂😂", date: "" },
  { id: 8, type: "image", src: "https://res.cloudinary.com/xy9gqdsv/image/upload/v1796721218/b16edb1e-3e44-40d9-9712-06be76143d24.jpg", caption: "That smile though 😍", date: "" },
  { id: 9, type: "image", src: "https://res.cloudinary.com/xy9gqdsv/image/upload/v1796721197/cc1fab77-65fc-4c1d-95b1-48049e7540f0.jpg", caption: "😭😭😭😭😂 i love this tho ❤️", date: "" },
  { id: 10, type: "image", src: "https://res.cloudinary.com/xy9gqdsv/image/upload/v1796721185/8f9cb7d0-23ed-4c2f-8e3e-a4b507f38f0e.jpg", caption: "i love you 💞", date: "" },
  { id: 11, type: "image", src: "https://res.cloudinary.com/xy9gqdsv/image/upload/v1796721169/30a049a8-0104-4477-8ee7-62b8e05e6401.jpg", caption: "My heart lives here ❤️", date: "" },
  { id: 12, type: "image", src: "https://res.cloudinary.com/xy9gqdsv/image/upload/v1796721158/c19e71d7-eafa-4f6b-b448-8cb4eafb6288.jpg", caption: "❤️🌸", date: "" },
  { id: 13, type: "image", src: "https://res.cloudinary.com/xy9gqdsv/image/upload/v1796721139/38e2bef8-d9af-4042-895e-624333bfa6d1.jpg", caption: "Every picture of you is my favorite 💗", date: "" },
  { id: 14, type: "image", src: "https://res.cloudinary.com/xy9gqdsv/image/upload/v1796721129/98d27e9b-66c7-4950-8e1d-451c65dfcf1d.jpg", caption: "our chat 😂❤️", date: "" },
  { id: 15, type: "video", src: "https://res.cloudinary.com/xy9gqdsv/video/upload/v1796721110/WhatsApp_Video_2026-12-07_at_8.57.24_PM.mp4", caption: "I'm so sorry 😂😂😂❤️", date: "" },
  { id: 16, type: "video", src: "https://res.cloudinary.com/xy9gqdsv/video/upload/v1796721075/WhatsApp_Video_2026-12-07_at_8.57.33_PM.mp4", caption: "Little moments that mean everything 💕", date: "" },
  { id: 17, type: "video", src: "https://res.cloudinary.com/xy9gqdsv/video/upload/v1796721044/WhatsApp_Video_2026-12-07_at_8.57.35_PM_1.mp4", caption: "love every moment of us together ❤️", date: "" },
  { id: 18, type: "video", src: "https://res.cloudinary.com/xy9gqdsv/video/upload/v1796721019/WhatsApp_Video_2026-12-07_at_8.57.35_PM.mp4", caption: "Replaying this one forever 😍", date: "" },
  { id: 19, type: "video", src: "https://res.cloudinary.com/xy9gqdsv/video/upload/v1796720993/WhatsApp_Video_2026-12-08_at_9.55.39_AM_2.mp4", caption: "on this day...... i will join you soon 😂💗", date: "" },
  { id: 20, type: "video", src: "https://res.cloudinary.com/xy9gqdsv/video/upload/v1796720981/WhatsApp_Video_2026-12-08_at_9.55.28_AM.mp4", caption: "I love every version of you😂❤️", date: "" },
  { id: 21, type: "video", src: "https://res.cloudinary.com/xy9gqdsv/video/upload/v1796720927/WhatsApp_Video_2026-12-08_at_9.55.25_AM.mp4", caption: "My happy place 🏡💞", date: "" },
  { id: 22, type: "video", src: "https://res.cloudinary.com/xy9gqdsv/video/upload/v1796720890/WhatsApp_Video_2026-12-08_at_9.55.07_AM.mp4", caption: "😂😂😍", date: "" },
  { id: 23, type: "image", src: "https://res.cloudinary.com/xy9gqdsv/image/upload/v1796720885/970bb1b5-1e79-4675-bb13-3c1e3864abb4.jpg", caption: "", date: "" },
  { id: 24, type: "video", src: "https://res.cloudinary.com/xy9gqdsv/video/upload/v1796720818/WhatsApp_Video_2026-12-08_at_9.55.39_AM.mp4", caption: "I love you moreeeeeeee 😂💕", date: "" },
  { id: 25, type: "video", src: "https://res.cloudinary.com/xy9gqdsv/video/upload/v1796720758/WhatsApp_Video_2026-12-08_at_9.57.05_AM.mp4", caption: "This video tho 😂😂😂", date: "" },
  { id: 26, type: "video", src: "https://res.cloudinary.com/xy9gqdsv/video/upload/v1796720735/WhatsApp_Video_2026-12-08_at_9.57.01_AM.mp4", caption: "The queen ❤️", date: "" },
  { id: 27, type: "image", src: "https://res.cloudinary.com/xy9gqdsv/image/upload/v1796720657/88091afe-032f-4eef-b2ac-754f0f235709.jpg", caption: "your fav sticker 😂", date: "" },
  { id: 28, type: "image", src: "https://res.cloudinary.com/xy9gqdsv/image/upload/v1796720644/6122e7fe-4d0c-4eb9-8369-33504a32407c.jpg", caption: "our only picture together ❤️", date: "" },
  { id: 29, type: "image", src: "https://res.cloudinary.com/xy9gqdsv/image/upload/v1796720638/fa7a8e4d-f33f-49f4-96d8-3ff9e5305573.jpg", caption: "My forever favorite 😍", date: "" },
  { id: 30, type: "image", src: "https://res.cloudinary.com/xy9gqdsv/image/upload/v1796720613/1651a101-5da9-45ff-a50c-4fa342864b4c.jpg", caption: "Shawty🍓❤️", date: "" },
  { id: 31, type: "image", src: "https://res.cloudinary.com/xy9gqdsv/image/upload/v1796720601/1cd6d37e-bdce-4678-8755-baebce5ecbb5.jpg", caption: "Small Enny ❤️", date: "" },
  { id: 32, type: "video", src: "https://res.cloudinary.com/xy9gqdsv/video/upload/v1796739993/WhatsApp_Video_2026-12-08_at_3.00.14_PM.mp4", caption: "memories 😂😂", date: "" },
  { id: 33, type: "video", src: "https://res.cloudinary.com/xy9gqdsv/video/upload/v1796740048/WhatsApp_Video_2026-12-08_at_3.01.21_PM.mp4", caption: "outfit check ❤️ ", date: "" },
  { id: 34, type: "image", src: "https://res.cloudinary.com/xy9gqdsv/image/upload/v1796740070/fb3eee10-3b65-453c-9f51-8fe99b5780b4.jpg", caption: "My love ❤️", date: "" },
  { id: 35, type: "video", src: "https://res.cloudinary.com/xy9gqdsv/video/upload/v1796740142/WhatsApp_Video_2026-12-08_at_3.01.22_PM.mp4", caption: "First and Last day at the gym 😂😂❤️", date: "" },
  { id: 36, type: "video", src: "https://res.cloudinary.com/xy9gqdsv/video/upload/v1796740157/WhatsApp_Video_2026-12-08_at_3.01.22_PM_1.mp4", caption: "😂❤️", date: "" },
  { id: 37, type: "video", src: "https://res.cloudinary.com/xy9gqdsv/video/upload/v1796740255/WhatsApp_Video_2026-12-08_at_3.02.18_PM.mp4", caption: "beautiful moments, together 😍", date: "" },
  { id: 38, type: "video", src: "https://res.cloudinary.com/xy9gqdsv/video/upload/v1796740323/WhatsApp_Video_2026-12-08_at_3.02.52_PM.mp4", caption: "one of my favorite memories 😍", date: "" },
  { id: 39, type: "video", src: "https://res.cloudinary.com/xy9gqdsv/video/upload/v1796740623/WhatsApp_Video_2026-12-08_at_3.04.06_PM.mp4", caption: "i so loveeeeeeee this moment😭😭❤️", date: "" },
  { id: 40, type: "video", src: "https://res.cloudinary.com/xy9gqdsv/video/upload/v1796740639/WhatsApp_Video_2026-12-08_at_3.04.12_PM.mp4", caption: "Go gurllll 😂❤️", date: "" },
  { id: 41, type: "video", src: "https://res.cloudinary.com/xy9gqdsv/video/upload/v1796740646/WhatsApp_Video_2026-12-08_at_3.04.12_PM_1.mp4", caption: "preetyyyyy ❤️", date: "" },
  { id: 42, type: "video", src: "https://res.cloudinary.com/xy9gqdsv/video/upload/v1796740740/WhatsApp_Video_2026-12-08_at_3.05.00_PM_1.mp4", caption: "i cherish every moment with you 😍", date: "" },
  { id: 43, type: "video", src: "https://res.cloudinary.com/xy9gqdsv/video/upload/v1796740783/WhatsApp_Video_2026-12-08_at_3.06.43_PM.mp4", caption: "one of our first video calls after when you got to Australia ❤️", date: "" },
  { id: 44, type: "video", src: "https://res.cloudinary.com/xy9gqdsv/video/upload/v1796740827/WhatsApp_Video_2026-12-08_at_3.06.43_PM_1.mp4", caption: "Excursion 😂❤️", date: "" },
  { id: 45, type: "video", src: "https://res.cloudinary.com/xy9gqdsv/video/upload/v1796740845/WhatsApp_Video_2026-12-08_at_3.06.43_PM_2.mp4", caption: "❤️", date: "" },
  { id: 46, type: "video", src: "https://res.cloudinary.com/xy9gqdsv/video/upload/v1796740915/WhatsApp_Video_2026-12-08_at_3.07.02_PM.mp4", caption: "early moments of when you joined marian college ❤️", date: "" },
  { id: 47, type: "video", src: "https://res.cloudinary.com/xy9gqdsv/video/upload/v1796740925/WhatsApp_Video_2026-12-08_at_3.07.02_PM_1.mp4", caption: "my love ❤️", date: "" },
  { id: 48, type: "video", src: "https://res.cloudinary.com/xy9gqdsv/video/upload/v1796740993/WhatsApp_Video_2026-12-08_at_3.08.09_PM.mp4", caption: "❤️", date: "" },
  { id: 49, type: "video", src: "https://res.cloudinary.com/xy9gqdsv/video/upload/v1796741006/WhatsApp_Video_2026-12-08_at_3.08.09_PM_1.mp4", caption: "❤️", date: "" },
  { id: 50, type: "image", src: "https://res.cloudinary.com/xy9gqdsv/image/upload/v1796741049/8ab3f028-8692-4311-94eb-c0a278eafb7c.jpg", caption: "❤️", date: "" },
  { id: 51, type: "image", src: "https://res.cloudinary.com/xy9gqdsv/image/upload/v1796741056/687e110f-8e45-4c41-abd3-65f0f7c3687f.jpg", caption: "❤️", date: "" },
  { id: 52, type: "video", src: "https://res.cloudinary.com/xy9gqdsv/video/upload/v1796741134/WhatsApp_Video_2026-12-08_at_9.58.38_AM.mp4", caption: "i've always loved you from the on set ❤️😍", date: "" },
  { id: 53, type: "image", src: "https://res.cloudinary.com/xy9gqdsv/image/upload/v1796741167/2487bea8-f0b1-4d47-a7ed-070b56399d30.jpg", caption: "just a random lucky guy", date: "" },
  { id: 54, type: "image", src: "https://res.cloudinary.com/xy9gqdsv/image/upload/v1796741330/7b39a845-f034-4dfb-8608-05addda46276.jpg", caption: "year 12 graduation ❤️", date: "" },
  { id: 55, type: "image", src: "https://res.cloudinary.com/xy9gqdsv/image/upload/v1796741338/5905dab5-6bb7-44a3-b268-5e4bd877105f.jpg", caption: "iconic picture fr❤️", date: "" },
  { id: 56, type: "video", src: "https://res.cloudinary.com/xy9gqdsv/video/upload/v1796742874/WhatsApp_Video_2026-12-08_at_4.13.48_PM_1.mp4", caption: "I'll choose you in every lifetime my love 😭❤️", date: "" },
  { id: 58, type: "image", src: "https://res.cloudinary.com/xy9gqdsv/image/upload/v1796915139/a393403a-aba7-42cb-a0ff-41b6699a0852.jpg", caption: "❤️😘😘", date: "" },
  { id: 59, type: "video", src: "https://res.cloudinary.com/xy9gqdsv/video/upload/v1796915197/WhatsApp_Video_2026-12-10_at_2.07.56_PM.mp4", caption: "❤️🔥🔥🔥", date: "" },
  { id: 60, type: "video", src: "https://res.cloudinary.com/xy9gqdsv/video/upload/v1796915209/WhatsApp_Video_2026-12-10_at_2.07.52_PM.mp4", caption: "❤️", date: "" },
  { id: 61, type: "image", src: "https://res.cloudinary.com/xy9gqdsv/image/upload/v1796915369/aecafcc0-344f-4673-bc06-11303c8c78dc.jpg", caption: "❤️", date: "" },
  { id: 62, type: "video", src: "https://res.cloudinary.com/xy9gqdsv/video/upload/v1796915545/WhatsApp_Video_2026-12-10_at_4.11.54_PM.mp4", caption: "❤️", date: "" },
  { id: 63, type: "video", src: "https://res.cloudinary.com/xy9gqdsv/video/upload/v1796915646/WhatsApp_Video_2026-12-10_at_4.12.02_PM.mp4", caption: "Exam days 😂❤️", date: "" },
  { id: 64, type: "video", src: "https://res.cloudinary.com/xy9gqdsv/video/upload/v1796915743/WhatsApp_Video_2026-12-10_at_4.13.39_PM.mp4", caption: "Cerfiretificate presentation❤️", date: "" },
  { id: 65, type: "video", src: "https://res.cloudinary.com/xy9gqdsv/video/upload/v1796915775/WhatsApp_Video_2026-12-10_at_4.13.40_PM.mp4", caption: "graduation ❤️", date: "" },
  { id: 66, type: "video", src: "https://res.cloudinary.com/xy9gqdsv/video/upload/v1796915784/WhatsApp_Video_2026-12-10_at_4.13.40_PM_1.mp4", caption: "celebration day❤️", date: "" },
  { id: 67, type: "video", src: "https://res.cloudinary.com/xy9gqdsv/video/upload/v1796915866/WhatsApp_Video_2026-12-10_at_4.13.41_PM.mp4", caption: "graduation ❤️", date: "" },
  { id: 68, type: "image", src: "https://res.cloudinary.com/xy9gqdsv/image/upload/v1796915893/d99d84a6-4334-4101-aa3a-a945df7ce216.jpg", caption: "❤️", date: "" },
  { id: 69, type: "video", src: "https://res.cloudinary.com/xy9gqdsv/video/upload/v1796915904/WhatsApp_Video_2026-12-10_at_4.13.41_PM_1.mp4", caption: "My favourive Asher 😂❤️❤️❤️", date: "" },
  { id: 70, type: "video", src: "https://res.cloudinary.com/xy9gqdsv/video/upload/v1796916045/WhatsApp_Video_2026-12-10_at_4.13.42_PM.mp4", caption: "❤️❤️❤️", date: "" },
  { id: 71, type: "video", src: "https://res.cloudinary.com/xy9gqdsv/video/upload/v1796915125/WhatsApp_Video_2026-12-10_at_2.10.34_PM.mp4", caption: "❤️❤️❤️", date: "" },
  { id: 72, type: "image", src: "https://res.cloudinary.com/xy9gqdsv/image/upload/v1796915539/6bed0918-0bf6-4e75-b3f7-e503f02fd3ff.jpg", caption: "❤️🔥", date: "" },
];