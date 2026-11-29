"use client";

import { useCallback, type ReactNode } from "react";
import { useSebaLagbeToolsI18n } from "@/app/seba-lagbe-tools/_i18n";

/**
 * Page-local, hydration-safe English ↔ Bangla translations for Bulk Photo Edit.
 *
 * English stays the canonical source string. Bangla is applied only when the
 * shared Sohoj language provider reports `bn`, so the processing/data layer can
 * continue using the original English catalog names and AI prompts unchanged.
 */
const BULK_PHOTO_BN: Record<string, string> = {
  "for this photo": "এই ছবির জন্য",
  "give all photos this": "সব ছবিতে এটাই দিন",
  "all photos now have this": "সব ছবিতে বসে গেছে",
  "back to normal": "আগের মতো করে দিন",
  "own clothes stay": "নিজের জামাই থাকবে",
  "to change clothes or size, tap the red button on top of each photo. if you do not, the photo keeps its own clothes and original size.": "জামা বা সাইজ বদলাতে চাইলে প্রতিটি ছবির উপরের লাল বোতামে চাপুন। না চাপলে ছবির নিজের জামাই থাকবে আর আসল সাইজেই আসবে।",
  "1. clothes": "১. জামা",
  "2. photo size": "২. ছবির সাইজ",
  "tap a picture to choose the clothes": "ছবিতে ট্যাপ করে জামা বাছুন",
  "choose a colour": "রং বাছুন",
  "show all clothes": "সব জামা দেখুন",
  "show fewer clothes": "কম দেখান",
  "tap a picture to choose the size": "ছবিতে ট্যাপ করে সাইজ বাছুন",
  "more sizes (university / job portal)": "আরও সাইজ (বিশ্ববিদ্যালয় / চাকরি)",
  "show fewer sizes": "কম সাইজ দেখান",
  "ok, done": "ঠিক আছে",
  "new clothes: press enhance again": "নতুন জামা চাইলে আবার 'উন্নত করুন' চাপুন",
  "outfit & size for this photo": "এই ছবির পোশাক ও সাইজ",
  "this photo has its own settings": "এই ছবির আলাদা সেটিং আছে",
  "the size applies when you download. for a new outfit, press enhance again.": "সাইজ ডাউনলোডের সময় প্রয়োগ হবে। নতুন পোশাক চাইলে আবার 'উন্নত করুন' চাপুন।",
  "outfit for all photos": "সব ছবির পোশাক",
  "photo size for all photos": "সব ছবির সাইজ",
  "settings for this photo only": "শুধু এই ছবির আলাদা সেটিং",
  "leave a choice on 'same as all photos' to use the shared setting.": "'সব ছবির মতোই' রাখলে সবার জন্য দেওয়া সেটিংই কাজ করবে।",
  "same as all photos": "সব ছবির মতোই",
  "own clothes": "নিজের জামা",
  "keep this photo's own clothes": "এই ছবির নিজের জামাই থাকুক",
  "choose a style and colour for this photo.": "এই ছবির জন্য জামার ধরন ও রং বেছে নিন।",
  "a different size for this photo": "এই ছবির জন্য আলাদা সাইজ",
  "reset to shared": "সবার মতো করে দিন",
  "save": "সংরক্ষণ করুন",
  "different sizes": "আলাদা আলাদা সাইজ",
  "photos with their own size use that size.": "যে ছবির আলাদা সাইজ দেওয়া আছে সেটি সেই সাইজেই হবে।",
  "outfit & size for this photo only": "শুধু এই ছবির পোশাক ও সাইজ",
  "tap the red button on a photo to give that photo its own outfit or size.": "কোনো ছবির আলাদা পোশাক বা সাইজ চাইলে ছবির উপরের লাল বোতামে চাপ দিন।",
  "outfit & size": "জামা ও সাইজ",
  "outfit is optional": "জামা বাছাই ঐচ্ছিক",
  "pick outfit & size": "জামা ও সাইজ বাছুন",
  "keep your clothes or change them, then choose the photo size.": "জামা রাখুন বা বদলান, তারপর ছবির সাইজ বাছুন।",
  "add 2 or more photos, pick an outfit (optional) and a size. everything else is done automatically for every photo.": "২টি বা তার বেশি ছবি যোগ করুন, চাইলে জামা বাছুন এবং সাইজ ঠিক করুন। বাকি সব প্রতিটি ছবিতে নিজে থেকেই হয়ে যাবে।",
  "done automatically for every photo": "প্রতিটি ছবিতে নিজে থেকেই হবে",
  "straight studio pose": "সোজা স্টুডিও পোজ",
  "clean, bright, even skin": "পরিষ্কার, উজ্জ্বল ও সমান ত্বক",
  "plain white background": "পরিষ্কার সাদা ব্যাকগ্রাউন্ড",
  "sharp, high-quality finish": "ধারালো, উচ্চ মানের ফিনিশ",
  "optional": "ঐচ্ছিক",
  "keep each photo's own clothes": "প্রতিটি ছবির নিজের জামাই থাকুক",
  "nothing changes, the clothes only get neatly straightened.": "জামা বদলাবে না, শুধু সোজা ও গোছানো হবে।",
  "change the clothes": "জামা বদলাতে চাই",
  "what do you want for the clothes?": "জামার ব্যাপারে কী চান?",
  "choose the clothes and colour": "জামা ও রং বাছুন",
  "what photo size do you want?": "ছবির সাইজ কী দিতে চান?",
  "next": "পরের ধাপ",
  "give all remaining photos this": "বাকি সব ছবিতে এটাই দিন",
  "choose clothes and size for each photo": "প্রতিটি ছবির জামা ও সাইজ বাছুন",
  "when you press enhance, each photo comes forward one by one. choose its clothes and size, then press ok.": "'উন্নত করুন' চাপলে প্রতিটি ছবি একটি একটি করে সামনে আসবে। জামা ও সাইজ বেছে 'ঠিক আছে' চাপুন।",
  "own colour": "নিজের পছন্দের রং",
  "back": "পেছনে যান",
  "choose one style and colour for all photos.": "সব ছবির জন্য একটি জামার ধরন ও রং বেছে নিন।",
  "photo size": "ছবির সাইজ",
  "open a group": "একটি বিভাগ খুলুন",
  "tick the tools you want": "পছন্দের টুলে টিক দিন",
  "press the start button below": "নিচের শুরু বোতামে চাপ দিন",
  "choose separately for every photo.": "প্রতিটি ছবির জন্য আলাদা কাজ বেছে নিন।",
  "the same tools will be applied to all photos.": "একই টুল সব ছবিতে প্রয়োগ হবে।",
  "tap a group below to see its tools": "টুল দেখতে নিচের যেকোনো বিভাগে ট্যাপ করুন",
  "video tutorial": "ভিডিও টিউটোরিয়াল",
  "how to use bulk photo edit": "বাল্ক ফটো এডিট কীভাবে ব্যবহার করবেন",
  "watch the bulk photo edit video tutorial": "বাল্ক ফটো এডিটের ভিডিও টিউটোরিয়াল দেখুন",
  "learn how to use bulk photo edit": "বাল্ক ফটো এডিট কীভাবে ব্যবহার করবেন শিখুন",
  "tap to watch the tutorial": "টিউটোরিয়াল দেখতে ট্যাপ করুন",
  "close video": "ভিডিও বন্ধ করুন",
  "watch video": "ভিডিও দেখুন",
  "replay video": "আবার দেখুন",
  "bulk photo edit": "একসঙ্গে অনেক ছবি সম্পাদনা",
  "select 2 or more photos, choose exact ai operations, and apply the same selected operation set to each photo individually.": "২টি বা তার বেশি ছবি নির্বাচন করুন, প্রয়োজনীয় এআই কাজগুলো বেছে নিন এবং একই নির্বাচিত কাজ প্রতিটি ছবিতে আলাদাভাবে প্রয়োগ করুন।",
  "2 or more photos": "২টি বা তার বেশি ছবি",
  "add photos": "ছবি যোগ করুন",
  "upload from phone": "ফোন থেকে ছবি আপলোড করুন",
  "select 2 or more photos": "২টি বা তার বেশি ছবি নির্বাচন করুন",
  "photo queue": "ছবির তালিকা",
  "selected": "নির্বাচিত",
  "clear all": "সব মুছে দিন",
  "no photos added yet": "এখনও কোনো ছবি যোগ করা হয়নি",
  "bulk editing needs at least two photos in the queue.": "একসঙ্গে সম্পাদনা করতে তালিকায় অন্তত ২টি ছবি থাকতে হবে।",
  "ai": "এআই",
  "done": "সম্পন্ন",
  "error": "ত্রুটি",
  "photos are ready for bulk editing.": "টি ছবি একসঙ্গে সম্পাদনার জন্য প্রস্তুত।",
  "ai editing tools": "এআই সম্পাদনার সরঞ্জাম",
  "ai editing tools ": "এআই সম্পাদনার সরঞ্জাম ",
  "ai tools": "এআই টুল",
  "select any tools you want to apply.": "যে টুলগুলো ব্যবহার করতে চান সেগুলো নির্বাচন করুন।",
  "clear": "পরিষ্কার করুন",
  "done · ": "সম্পন্ন · ",
  "selected ai operations": "নির্বাচিত এআই কাজ",
  "open a group, choose exact ai operations, then apply that same operation set to every photo separately.": "একটি বিভাগ খুলে নির্দিষ্ট এআই কাজগুলো বেছে নিন, তারপর একই কাজের সেট প্রতিটি ছবিতে আলাদাভাবে প্রয়োগ করুন।",
  "add at least 2 photos to enable bulk ai enhancement.": "একসঙ্গে এআই সম্পাদনা চালু করতে অন্তত ২টি ছবি যোগ করুন।",
  "choose one or more ai tools above to prepare this bulk edit.": "এই একসঙ্গে সম্পাদনা প্রস্তুত করতে উপরের তালিকা থেকে অন্তত একটি এআই টুল নির্বাচন করুন।",
  "processing photo ": "ছবি প্রক্রিয়াকরণ চলছে ",
  "of ": "এর মধ্যে ",
  ". keep this tab open until the batch finishes.": ". কাজটি শেষ না হওয়া পর্যন্ত এই ট্যাবটি খোলা রাখুন।",
  "enhance": "উন্নত করুন",
  "selected ai tools will apply to every selected photo": "নির্বাচিত এআই টুলগুলো প্রতিটি নির্বাচিত ছবিতে প্রয়োগ হবে",
  "selected ai tools will apply to every selected photo.": "নির্বাচিত এআই টুলগুলো প্রতিটি নির্বাচিত ছবিতে প্রয়োগ হবে।",
  "exact ai tools will apply to every selected photo": "নির্বাচিত সব ছবিতে এই সংখ্যক নির্দিষ্ট এআই টুল প্রয়োগ হবে",
  "exact ai tools will apply to every selected photo.": "নির্বাচিত সব ছবিতে এই নির্দিষ্ট এআই টুলগুলো প্রয়োগ হবে।",
  "bulk ai results": "একসঙ্গে এআই সম্পাদনার ফলাফল",
  "each photo is sent to the existing ai edit pipeline separately, so one photo never becomes a collage or a replacement for another.": "প্রতিটি ছবি বিদ্যমান এআই সম্পাদনা প্রক্রিয়ায় আলাদাভাবে পাঠানো হয়, তাই একটি ছবি কখনও অন্য ছবির সঙ্গে মিশে যায় না বা অন্য ছবির জায়গা নেয় না।",
  "processing": "প্রক্রিয়াকরণ চলছে",
  "failed": "ব্যর্থ",
  "add more": "আরও যোগ করুন",
  "photo ": "ছবি ",
  "ai result": "এআই ফলাফল",
  "waiting": "অপেক্ষমাণ",
  "ai editing...": "এআই সম্পাদনা চলছে…",
  "applying selected operations only": "শুধু নির্বাচিত কাজগুলোই প্রয়োগ করা হচ্ছে",
  "completed": "সম্পন্ন হয়েছে",
  "ai edit failed": "এআই সম্পাদনা ব্যর্থ হয়েছে",
  "ready to download": "ডাউনলোডের জন্য প্রস্তুত",
  "this photo is being edited": "এই ছবিটি সম্পাদনা করা হচ্ছে",
  "retry this photo": "এই ছবিতে আবার চেষ্টা করুন",
  "waiting for the ai queue": "এআই কিউতে অপেক্ষা করছে",
  "download": "ডাউনলোড",
  "retry": "আবার চেষ্টা করুন",
  "subscription required": "সাবস্ক্রিপশন প্রয়োজন",
  "premium access": "প্রিমিয়াম সুবিধা",
  "your subscription access is checked securely before paid actions are run.": "পেইড কাজ শুরু করার আগে আপনার সাবস্ক্রিপশনের অনুমতি নিরাপদভাবে যাচাই করা হয়।",
  "checking access...": "অ্যাক্সেস যাচাই করা হচ্ছে…",
  "locked": "লক করা আছে",
  "close": "বন্ধ করুন",
  "an active subscription is required to use the ai features on this page.": "এই পৃষ্ঠার এআই ফিচারগুলো ব্যবহার করতে একটি সক্রিয় সাবস্ক্রিপশন প্রয়োজন।",
  "once your subscription is active, this lock will disappear automatically and you can use all features on the page.": "আপনার সাবস্ক্রিপশন সক্রিয় হলে এই লকটি স্বয়ংক্রিয়ভাবে সরে যাবে এবং আপনি পৃষ্ঠার সব ফিচার ব্যবহার করতে পারবেন।",
  "view subscription plans": "সাবস্ক্রিপশনের প্ল্যান দেখুন",
  "add 2 or more photos": "২টি বা তার বেশি ছবি যোগ করুন",
  "add your photos, select the exact ai operations you need, and process the batch one photo at a time.": "আপনার ছবি যোগ করুন, প্রয়োজনীয় এআই কাজগুলো নির্বাচন করুন এবং ব্যাচটি একবারে একটি করে ছবি প্রক্রিয়াকরণ করুন।",
  "bulk editing requires at least 2 photos.": "একসঙ্গে সম্পাদনার জন্য অন্তত ২টি ছবি প্রয়োজন।",
  "choose at least one ai tool before enhancing.": "উন্নত সম্পাদনা শুরু করার আগে অন্তত একটি এআই টুল নির্বাচন করুন।",
  "add at least one more photo before bulk enhancement can run.": "একসঙ্গে এআই সম্পাদনা চালানোর আগে আরও অন্তত একটি ছবি যোগ করুন।",
  "starting ai bulk editing for": "এআই-এর মাধ্যমে একসঙ্গে সম্পাদনা শুরু হচ্ছে",
  "photos. each photo is processed separately to preserve its own identity and details.": "টি ছবি। প্রতিটি ছবির পরিচয় ও নিজস্ব বিবরণ ঠিক রাখতে ছবি আলাদাভাবে প্রক্রিয়াকরণ করা হচ্ছে।",
  "completed successfully": "সফলভাবে সম্পন্ন হয়েছে",
  "photos were ai edited.": "টি ছবিতে এআই সম্পাদনা করা হয়েছে।",
  "bulk editing finished": "একসঙ্গে সম্পাদনা শেষ হয়েছে",
  "completed and": "টি সম্পন্ন এবং",
  "failed. you can run the batch again after checking the failed photos.": "টি ব্যর্থ হয়েছে। ব্যর্থ ছবিগুলো দেখে আবার ব্যাচটি চালাতে পারেন।",
  "retrying": "আবার চেষ্টা করা হচ্ছে",
  "with the same selected ai tools...": "একই নির্বাচিত এআই টুলগুলো দিয়ে…",
  "was edited successfully.": "ছবিটি সফলভাবে সম্পাদনা করা হয়েছে।",
  "retry failed for": "আবার চেষ্টা ব্যর্থ হয়েছে:",
  "unknown ai editing error.": "অজানা এআই সম্পাদনা ত্রুটি।",
  "unknown error.": "অজানা ত্রুটি।",
  "ai service returned an unreadable response": "এআই সেবা পাঠযোগ্য নয় এমন উত্তর দিয়েছে",
  "ai editing failed for photo": "এই ছবির এআই সম্পাদনা ব্যর্থ হয়েছে",
  "ai editing failed": "এআই সম্পাদনা ব্যর্থ হয়েছে",
  "non-image files were skipped.": "ছবির ফাইল নয় এমন ফাইলগুলো বাদ দেওয়া হয়েছে।",
  "files over 15 mb were skipped.": "১৫ এমবির বেশি ফাইলগুলো বাদ দেওয়া হয়েছে।",
  "non-image files were skipped and files over 15 mb were skipped.": "ছবির ফাইল নয় এমন ফাইল এবং ১৫ এমবির বেশি ফাইলগুলো বাদ দেওয়া হয়েছে।",
  "non-image files were skipped and files over 15 mb were skipped": "ছবির ফাইল নয় এমন ফাইল এবং ১৫ এমবির বেশি ফাইলগুলো বাদ দেওয়া হয়েছে",
  "only 20 photos can be kept in one batch.": "একটি ব্যাচে সর্বোচ্চ ২০টি ছবি রাখা যাবে।",
  "retry failed": "আবার চেষ্টা ব্যর্থ হয়েছে",
  "photo": "ছবি",
  "photos": "ছবি",
  "processed": "প্রক্রিয়াকৃত",
  "ready": "প্রস্তুত",
  "upload": "আপলোড",
  "remove photo": "ছবি সরান",
  "selected photo": "নির্বাচিত ছবি",
  "ai edited photo": "এআই সম্পাদিত ছবি",
  "bulk preview": "একসঙ্গে সম্পাদনার পূর্বরূপ",
  "keep this tab open until the batch finishes.": "কাজটি শেষ না হওয়া পর্যন্ত এই ট্যাবটি খোলা রাখুন।",
  "crop & rotate image": "ছবি ক্রপ ও ঘোরান",
  "independent photo crop • canvas fit after crop": "আলাদাভাবে ছবি ক্রপ করুন • ক্রপের পর ক্যানভাসের সঙ্গে মানিয়ে নেওয়া হবে",
  "close crop editor": "ক্রপ এডিটর বন্ধ করুন",
  "crop preview": "ক্রপের পূর্বরূপ",
  "preparing image…": "ছবি প্রস্তুত করা হচ্ছে…",
  "preparing...": "প্রস্তুত করা হচ্ছে…",
  "could not read the photo. please try again.": "ছবিটি পড়া যায়নি। আবার চেষ্টা করুন।",
  "could not prepare the cropped image.": "ক্রপ করা ছবি প্রস্তুত করা যায়নি।",
  "could not create the cropped image.": "ক্রপ করা ছবি তৈরি করা যায়নি।",
  "could not crop the photo.": "ছবিটি ক্রপ করা যায়নি।",
  "please adjust the crop and try again.": "ক্রপের অংশ ঠিক করে আবার চেষ্টা করুন।",
  "zoom out": "জুম কমান",
  "zoom in": "জুম বাড়ান",
  "rotate image": "ছবি ঘোরান",
  "mirror image": "ছবি আয়না করুন",
  "rotate": "ঘোরান",
  "mirror": "আয়না করুন",
  "no crop needed": "ক্রপ করার দরকার নেই",
  "cropping…": "ক্রপ করা হচ্ছে…",
  "finish the current crop before adding more photos.": "আরও ছবি যোগ করার আগে বর্তমান ছবির ক্রপ সম্পন্ন করুন।",
  "photo crop cancelled. no new photos were added.": "ছবি ক্রপ বাতিল করা হয়েছে। নতুন কোনো ছবি যোগ করা হয়নি।",

  // Redesigned layout (steps, upload, results).
  "choose ai tools": "এআই টুল বাছুন",
  "start & download": "শুরু করুন ও ডাউনলোড",
  "at least 2 photos": "কমপক্ষে ২টি ছবি",
  "pick what to apply": "কী কী প্রয়োগ হবে বেছে নিন",
  "get your results": "ফলাফল পেয়ে যান",
  "click to add photos or drag them here": "ছবি যোগ করতে ক্লিক করুন অথবা এখানে টেনে আনুন",
  "drop photos here": "ছবি এখানে ছেড়ে দিন",
  "jpg, png, webp · up to 15 mb each": "JPG, PNG, WEBP · প্রতিটি সর্বোচ্চ ১৫ এমবি",
  "download all": "সব ডাউনলোড করুন",
  "original": "আসল ছবি",
  "show original": "আসল ছবি দেখুন",
  "show ai result": "এআই ফলাফল দেখুন",
  "select all": "সব নির্বাচন করুন",
  "at least 2 photos added": "কমপক্ষে ২টি ছবি যোগ করা হয়েছে",
  "at least 1 ai tool selected": "কমপক্ষে ১টি এআই টুল নির্বাচন করা হয়েছে",
  "upload your photos": "ছবি আপলোড করুন",
  "add 2 to 20 photos in one go.": "একসঙ্গে ২ থেকে ২০টি ছবি যোগ করুন।",
  "select ai tools": "এআই টুল নির্বাচন করুন",
  "choose exactly what you want to change.": "ঠিক কী কী বদলাতে চান তা বেছে নিন।",
  "download results": "ফলাফল ডাউনলোড করুন",
  "each photo is edited separately and saved to my files.": "প্রতিটি ছবি আলাদাভাবে সম্পাদিত হয় এবং আমার ফাইলে সেভ হয়।",

  "guide me step by step": "ধাপে ধাপে গাইড করুন",
  // Per-photo guided tool selection.
  "same for all photos": "সব ছবিতে একই",
  "different for each photo": "প্রতিটি ছবিতে আলাদা",
  "go photo by photo and choose exactly what to apply to each one.": "ছবি ধরে ধরে বেছে নিন প্রতিটি ছবিতে ঠিক কী প্রয়োগ হবে।",
  "what should we apply to this photo?": "এই ছবিতে কী প্রয়োগ করতে চান?",
  "next photo": "পরের ছবি",
  "copy to all photos": "সব ছবিতে কপি করুন",
  "pick tools": "টুল বাছুন",
  "choose at least one ai tool for every photo before enhancing.": "উন্নত সম্পাদনা শুরু করার আগে প্রতিটি ছবির জন্য অন্তত একটি এআই টুল নির্বাচন করুন।",

  // Catalog: preset names and descriptions.
  "face enhance": "মুখের উন্নতিসাধন",
  "ai retouching for face, skin and facial details.": "মুখ, ত্বক ও মুখের সূক্ষ্ম বিবরণ উন্নত করার জন্য এআই সম্পাদনা।",
  "photo color": "ছবির রঙ",
  "ai color correction, recovery and color balance.": "এআই-এর মাধ্যমে রঙ সংশোধন, রঙ পুনরুদ্ধার ও রঙের ভারসাম্য ঠিক করা।",
  "photo light": "ছবির আলো",
  "ai exposure, lighting and tonal corrections.": "এআই-এর মাধ্যমে এক্সপোজার, আলো ও টোনের সংশোধন।",
  "dress style": "পোশাকের ধরন",
  "ai clothing edits while preserving the person.": "ব্যক্তির পরিচয় অক্ষুণ্ন রেখে এআই-এর মাধ্যমে পোশাক সম্পাদনা।",
  "photo background": "ছবির ব্যাকগ্রাউন্ড",
  "ai background separation, replacement and cleanup.": "এআই-এর মাধ্যমে ব্যাকগ্রাউন্ড আলাদা করা, পরিবর্তন ও পরিষ্কার করা।",
  "old photo to new": "পুরোনো ছবি থেকে নতুন",
  "restore damaged, faded and low-detail old photos.": "ক্ষতিগ্রস্ত, বিবর্ণ ও কম-বিবরণযুক্ত পুরোনো ছবি পুনরুদ্ধার করুন।",
  "studio image": "স্টুডিও ছবি",
  "ai studio lighting and professional portrait finishing.": "এআই স্টুডিও আলো ও পেশাদার প্রতিকৃতি সম্পাদনা।",

  // Face Enhance tools.
  "skin smoothing": "ত্বক মসৃণ করা",
  "smooth skin while keeping natural texture.": "প্রাকৃতিক ত্বকের গঠন বজায় রেখে ত্বক মসৃণ করুন।",
  "blemish removal": "দাগ দূর করা",
  "clean spots, acne and small distractions.": "দাগ, ব্রণ ও ছোটখাটো ত্রুটি পরিষ্কার করুন।",
  "dark circle fix": "চোখের নিচের কালচে ভাব কমানো",
  "reduce visible under-eye darkness naturally.": "চোখের নিচের দৃশ্যমান কালচে ভাব স্বাভাবিকভাবে কমান।",
  "teeth whitening": "দাঁত সাদা করা",
  "brighten teeth with a natural finish.": "স্বাভাবিক দেখায় এমনভাবে দাঁত উজ্জ্বল করুন।",
  "eye enhance": "চোখের উন্নতিসাধন",
  "improve eye clarity, brightness and detail.": "চোখের স্বচ্ছতা, উজ্জ্বলতা ও সূক্ষ্ম বিবরণ উন্নত করুন।",
  "wrinkle softening": "ভাঁজের রেখা নরম করা",
  "soften prominent wrinkles without flattening the face.": "মুখের স্বাভাবিক গঠন নষ্ট না করে স্পষ্ট ভাঁজের রেখা নরম করুন।",
  "face relighting": "মুখের আলো সামঞ্জস্য করা",
  "add balanced light to the face and restore depth.": "মুখে ভারসাম্যপূর্ণ আলো যোগ করে স্বাভাবিক গভীরতা ফিরিয়ে আনুন।",
  "hair detail enhance": "চুলের সূক্ষ্ম বিবরণ উন্নত করা",
  "recover fine hair detail and reduce dullness.": "চুলের সূক্ষ্ম বিবরণ ফিরিয়ে এনে নিস্তেজভাব কমান।",

  // Photo Color tools.
  "auto color": "স্বয়ংক্রিয় রঙ সংশোধন",
  "automatically correct overall color and cast.": "ছবির সামগ্রিক রঙ ও রঙের আভা স্বয়ংক্রিয়ভাবে সংশোধন করুন।",
  "white balance": "সাদা ভারসাম্য",
  "neutralize unwanted warm or cool color casts.": "অপ্রয়োজনীয় উষ্ণ বা ঠান্ডা রঙের আভা নিরপেক্ষ করুন।",
  "vibrance boost": "রঙের প্রাণবন্ততা বাড়ানো",
  "add life to muted colors while protecting skin tones.": "ত্বকের রঙ ঠিক রেখে ম্লান রঙগুলোকে আরও প্রাণবন্ত করুন।",
  "saturation balance": "রঙের তীব্রতার ভারসাম্য",
  "recover color intensity without harsh oversaturation.": "অতিরিক্ত তীব্রতা না বাড়িয়ে রঙের শক্তি ফিরিয়ে আনুন।",
  "skin tone balance": "ত্বকের রঙের ভারসাম্য",
  "keep facial skin tones consistent and natural.": "মুখের ত্বকের রঙকে সামঞ্জস্যপূর্ণ ও স্বাভাবিক রাখুন।",
  "colorize b&w": "সাদা-কালো ছবিতে রঙ যোগ",
  "add realistic color to black-and-white photos.": "সাদা-কালো ছবিতে বাস্তবসম্মত রঙ যোগ করুন।",
  "color harmony": "রঙের সামঞ্জস্য",
  "balance the main colors for a cleaner visual palette.": "আরও পরিষ্কার দৃশ্যমান রঙের সমন্বয়ের জন্য প্রধান রঙগুলোর ভারসাম্য ঠিক করুন।",

  // Photo Light tools.
  "exposure fix": "এক্সপোজার ঠিক করা",
  "correct underexposure or overexposure.": "কম বা বেশি এক্সপোজার ঠিক করুন।",
  "highlight recovery": "উজ্জ্বল অংশের বিবরণ ফিরিয়ে আনা",
  "recover detail from bright areas.": "অতিরিক্ত উজ্জ্বল অংশ থেকে হারিয়ে যাওয়া বিবরণ ফিরিয়ে আনুন।",
  "shadow recovery": "অন্ধকার অংশের বিবরণ ফিরিয়ে আনা",
  "lift dark areas while preserving contrast.": "কনট্রাস্ট বজায় রেখে অন্ধকার অংশ উজ্জ্বল করুন।",
  "ai relight": "এআই দিয়ে আলো ঠিক করা",
  "rebalance light direction and depth across the photo.": "পুরো ছবিতে আলোর দিক ও গভীরতার ভারসাম্য ঠিক করুন।",
  "contrast balance": "কনট্রাস্টের ভারসাম্য",
  "improve tonal separation without crushing details.": "বিবরণ নষ্ট না করে টোনের পার্থক্য আরও পরিষ্কার করুন।",
  "dehaze": "কুয়াশা কমানো",
  "reduce haze and restore scene clarity.": "কুয়াশা বা ধোঁয়াশা কমিয়ে দৃশ্যের স্বচ্ছতা ফিরিয়ে আনুন।",

  // Dress Style tools.
  "outfit color change": "পোশাকের রঙ পরিবর্তন",
  "change clothing color while preserving the outfit shape.": "পোশাকের আকৃতি ঠিক রেখে তার রঙ পরিবর্তন করুন।",
  "pattern swap": "নকশা পরিবর্তন",
  "replace a clothing pattern or texture.": "পোশাকের নকশা বা গঠন পরিবর্তন করুন।",
  "clothing cleanup": "পোশাক পরিষ্কার করা",
  "remove wrinkles, lint and minor clothing distractions.": "পোশাকের ভাঁজ, লিন্ট ও ছোটখাটো ত্রুটি দূর করুন।",
  "outfit relight": "পোশাকে আলো সামঞ্জস্য করা",
  "match clothing lighting to the scene naturally.": "দৃশ্যের সঙ্গে সামঞ্জস্য রেখে পোশাকের আলো স্বাভাবিকভাবে ঠিক করুন।",

  // Photo Background tools.
  "background remove": "ব্যাকগ্রাউন্ড সরানো",
  "cut out the main subject cleanly.": "মূল বিষয়টিকে পরিষ্কারভাবে আলাদা করুন।",
  "background blur": "ব্যাকগ্রাউন্ড ঝাপসা করা",
  "create a portrait-style depth blur.": "প্রতিকৃতি ছবির মতো গভীরতার ঝাপসা প্রভাব তৈরি করুন।",
  "background replace": "ব্যাকগ্রাউন্ড পরিবর্তন",
  "generate or place a new background behind the subject.": "বিষয়ের পেছনে নতুন ব্যাকগ্রাউন্ড তৈরি বা বসান।",
  "background cleanup": "ব্যাকগ্রাউন্ড পরিষ্কার করা",
  "remove distracting background objects or clutter.": "ব্যাকগ্রাউন্ডের বিরক্তিকর বস্তু বা অগোছালো অংশ সরান।",
  "background relight": "ব্যাকগ্রাউন্ডের আলো সামঞ্জস্য করা",
  "match background light with the subject.": "বিষয়ের সঙ্গে ব্যাকগ্রাউন্ডের আলোর সামঞ্জস্য করুন।",

  // Old photo tools.
  "scratch repair": "আঁচড় মেরামত",
  "repair scratches and visible surface damage.": "আঁচড় ও দৃশ্যমান পৃষ্ঠের ক্ষতি মেরামত করুন।",
  "dust & artifact removal": "ধুলো ও ত্রুটি দূর করা",
  "clean dust, marks and scanning artifacts.": "ধুলো, দাগ ও স্ক্যানিংয়ের ত্রুটি পরিষ্কার করুন।",
  "photo colorize": "ছবিতে রঙ যোগ",
  "colorize faded or black-and-white historical photos.": "বিবর্ণ বা সাদা-কালো পুরোনো ছবিতে রঙ যোগ করুন।",
  "face restoration": "মুখ পুনরুদ্ধার",
  "recover missing or soft facial details.": "হারিয়ে যাওয়া বা ঝাপসা মুখের সূক্ষ্ম বিবরণ ফিরিয়ে আনুন।",
  "detail recovery": "বিবরণ পুনরুদ্ধার",
  "improve sharpness and lost fine detail.": "তীক্ষ্ণতা ও হারিয়ে যাওয়া সূক্ষ্ম বিবরণ উন্নত করুন।",

  // Studio tools.
  "studio light": "স্টুডিও আলো",
  "create a clean professional portrait lighting setup.": "পরিষ্কার ও পেশাদার প্রতিকৃতির মতো আলোর ব্যবস্থা তৈরি করুন।",
  "professional background": "পেশাদার ব্যাকগ্রাউন্ড",
  "place the subject into a clean studio environment.": "বিষয়টিকে একটি পরিষ্কার স্টুডিও পরিবেশে বসান।",
  "portrait relight": "প্রতিকৃতির আলো ঠিক করা",
  "shape facial light for a studio-style result.": "স্টুডিও-ধাঁচের ফলাফলের জন্য মুখের আলোকে সুন্দরভাবে সামঞ্জস্য করুন।",
  "softbox effect": "সফটবক্স প্রভাব",
  "simulate soft, flattering studio light.": "নরম ও আকর্ষণীয় স্টুডিও আলোর প্রভাব তৈরি করুন।",
  "studio retouch": "স্টুডিও রিটাচ",
  "apply a final clean professional portrait finish.": "পরিষ্কার ও পেশাদার প্রতিকৃতির জন্য চূড়ান্ত রিটাচ প্রয়োগ করুন।",
  "Your photo is generating, please wait.": "আপনার ছবি তৈরি হচ্ছে, অনুগ্রহ করে অপেক্ষা করুন।",
  "Measuring your photo": "আপনার ছবির মাপ নেওয়া হচ্ছে",
  "Detecting face and landmarks": "মুখ ও ল্যান্ডমার্ক শনাক্ত করা হচ্ছে",
  "Aligning to the selected size": "নির্বাচিত মাপে সাজানো হচ্ছে",
  "Preparing the background": "ব্যাকগ্রাউন্ড প্রস্তুত করা হচ্ছে",
  "Fitting the clothing": "কাপড় পরানো হচ্ছে",
  "Refining the details": "ছোট ছোট ডিটেইল ঠিক করা হচ্ছে",
  "Applying selected AI tools": "নির্বাচিত এআই টুল প্রয়োগ করা হচ্ছে",
  "Matching the template style": "টেমপ্লেটের স্টাইল মেলানো হচ্ছে",
  "Keeping your own identity": "আপনার চেহারা অক্ষুণ্ণ রাখা হচ্ছে",
  "photo size (optional)": "ছবির সাইজ (ঐচ্ছিক)",
  "original size": "আসল সাইজ",
  "keep the ai result as it is": "এআই রেজাল্ট যেমন আছে তেমনই থাকবে",
  "passport": "পাসপোর্ট",
  "e-pass": "ই-পাসপোর্ট",
  "visa": "ভিসা",
  "birth certificate": "জন্ম নিবন্ধন",
  "university / job portal size": "বিশ্ববিদ্যালয় / চাকরির পোর্টালের সাইজ",
  "university / job portal size…": "বিশ্ববিদ্যালয় / চাকরির পোর্টালের সাইজ…",
  "download format": "ডাউনলোডের ফরম্যাট",
  "every result is cropped to this size when you download or print.": "ডাউনলোড বা প্রিন্টের সময় প্রতিটি ছবি এই সাইজে কেটে দেওয়া হবে।",
  "pick a size to get passport, visa or admission-ready photos in one go.": "একটি সাইজ বেছে নিন, একবারেই পাসপোর্ট, ভিসা বা ভর্তির উপযোগী ছবি পাবেন।",
  "background colour": "ব্যাকগ্রাউন্ডের রঙ",
  "pick a solid colour, or leave it empty and let the ai choose.": "একটি রঙ বেছে নিন, অথবা ফাঁকা রাখুন, এআই নিজেই ঠিক করবে।",
  "custom": "কাস্টম",
  "white": "সাদা",
  "light blue": "হালকা নীল",
  "blue": "নীল",
  "grey": "ধূসর",
  "teal": "টিল",
  "cream": "ক্রিম",
  "black": "কালো",
  "navy": "নেভি",
  "maroon": "মেরুন",
  "green": "সবুজ",
  "sky blue": "আকাশি",
  "beige": "বেইজ",
  "outfit": "পোশাক",
  "choose a clothing style and its colour, or leave them empty to keep the outfit.": "পোশাকের স্টাইল ও রঙ বেছে নিন, অথবা ফাঁকা রাখলে আগের পোশাকই থাকবে।",
  "clothing style": "পোশাকের স্টাইল",
  "keep the current outfit style": "বর্তমান পোশাকের স্টাইল রাখুন",
  "drag to compare": "টেনে আগে-পরে দেখুন",
  "download all (zip)": "সব ডাউনলোড (ZIP)",
  "pdf": "PDF",
  "print sheet": "প্রিন্ট শিট",
  "use recent photos": "সাম্প্রতিক ছবি ব্যবহার করুন",
  "loading your recent photos...": "আপনার সাম্প্রতিক ছবি লোড হচ্ছে...",
  "recent photos could not be loaded. please try again.": "সাম্প্রতিক ছবি লোড করা যায়নি। আবার চেষ্টা করুন।",
  "no recent photos yet. photos you make in the ai editor will show up here.": "এখনও কোনো সাম্প্রতিক ছবি নেই। এআই এডিটরে বানানো ছবি এখানে দেখা যাবে।",
  "recent photo": "সাম্প্রতিক ছবি",
  "select photos to add": "যোগ করার জন্য ছবি বাছুন",
  "search ai tools...": "এআই টুল খুঁজুন...",
  "search ai tools": "এআই টুল খুঁজুন",
  "clear search": "সার্চ মুছুন",
  "no matching tools. try another word.": "কোনো টুল মেলেনি। অন্য শব্দ দিয়ে চেষ্টা করুন।",
  "choose at least one ai tool for every photo to start.": "শুরু করতে প্রতিটি ছবির জন্য কমপক্ষে একটি এআই টুল বাছুন।",
  "choose at least one ai tool to start.": "শুরু করতে কমপক্ষে একটি এআই টুল বাছুন।",
  "the photo could not be downloaded. please try again.": "ছবিটি ডাউনলোড করা যায়নি। আবার চেষ্টা করুন।",
  "the zip could not be created. please try again.": "ZIP তৈরি করা যায়নি। আবার চেষ্টা করুন।",
  "the pdf could not be created. please try again.": "PDF তৈরি করা যায়নি। আবার চেষ্টা করুন।",
  "the print sheet could not be prepared. please try again.": "প্রিন্ট শিট প্রস্তুত করা যায়নি। আবার চেষ্টা করুন।",
  "light grey": "হালকা ধূসর",
  "red": "লাল",
  "passport, visa, nid": "পাসপোর্ট, ভিসা, NID",
  "visa, office files": "ভিসা, অফিস ফাইল",
  "job, admission forms": "চাকরি, ভর্তি ফর্ম",
  "id card": "আইডি কার্ড",
  "student, office id": "স্টুডেন্ট, অফিস আইডি",
  "some id cards": "কিছু আইডি কার্ড",
  "your own custom colour": "নিজের পছন্দের রঙ (কাস্টম)",
  "the colour is applied when you press enhance.": "'উন্নত করুন' চাপলে এই রঙ বসবে।",
  "clean solid background": "পরিষ্কার একরঙা ব্যাকগ্রাউন্ড",
  "choose the background colour": "ব্যাকগ্রাউন্ডের রঙ বাছুন",
  "tap a colour to choose the background": "রঙে ট্যাপ করে ব্যাকগ্রাউন্ড বাছুন",
  "change the photo size": "ছবির সাইজ বদলাতে চান?",
  "in progress": "কাজ চলছে",
  "all done": "সম্পন্ন",
  "something went wrong": "একটু সমস্যা হয়েছে",
};

function normalizeBulkText(value: string) {
  return value
    .replace(/\\n/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

function formatPreserved(source: string, translated: string) {
  const lead = source.match(/^\s*/)?.[0] ?? "";
  const trail = source.match(/\s*$/)?.[0] ?? "";
  return `${lead}${translated}${trail}`;
}

function translateBulkPhotoText(value: string, locale: string | undefined): string {
  const source = String(value ?? "");
  if (!locale || !String(locale).toLowerCase().startsWith("bn")) return source;

  const key = normalizeBulkText(source);
  const exact = BULK_PHOTO_BN[key];
  if (exact) return formatPreserved(source, exact);

  let match = key.match(/^(\d+)\s+selected$/i);
  if (match) return `${match[1]}টি নির্বাচিত`;

  match = key.match(/^add (\d+) selected$/i);
  if (match) return `${match[1]}টি নির্বাচিত ছবি যোগ করুন`;

  match = key.match(/^add (\d+) more photos? to start\.$/i);
  if (match) return `শুরু করতে আরও ${match[1]}টি ছবি যোগ করুন।`;

  match = key.match(/^(\d+)\/(\d+)\s+photos ready$/i);
  if (match) return `${match[1]}/${match[2]}টি ছবি প্রস্তুত`;

  match = key.match(/^photo (\d+) ai operations$/i);
  if (match) return `ছবি ${match[1]}-এর এআই কাজ`;

  match = key.match(/^every photo has at least 1 tool \((\d+)\/(\d+)\)$/i);
  if (match) return `প্রতিটি ছবিতে কমপক্ষে ১টি টুল আছে (${match[1]}/${match[2]})`;

  match = key.match(/^(\d+)\s+photos?$/i);
  if (match) return `${match[1]}টি ছবি`;

  match = key.match(/^(\d+)\s+ai tools?$/i);
  if (match) return `${match[1]}টি এআই টুল`;

  match = key.match(/^(\d+)\/(\d+)\s+processed$/i);
  if (match) return `${match[1]}/${match[2]} প্রক্রিয়াকৃত`;

  match = key.match(/^(\d+)\s+ready$/i);
  if (match) return `${match[1]}টি প্রস্তুত`;

  match = key.match(/^(\d+)\s+failed$/i);
  if (match) return `${match[1]}টি ব্যর্থ`;

  match = key.match(/^(\d+)\s+processing$/i);
  if (match) return `${match[1]}টি প্রক্রিয়াকরণে`;

  match = key.match(/^photo\s+(\d+)$/i);
  if (match) return `ছবি ${match[1]}`;

  match = key.match(/^selected photo\s+(\d+)$/i);
  if (match) return `নির্বাচিত ছবি ${match[1]}`;

  match = key.match(/^ai edited photo\s+(\d+)$/i);
  if (match) return `এআই সম্পাদিত ছবি ${match[1]}`;

  match = key.match(/^bulk preview\s+(\d+)$/i);
  if (match) return `একসঙ্গে সম্পাদনার পূর্বরূপ ${match[1]}`;

  match = key.match(/^processing (\d+)\/(\d+)$/i);
  if (match) return `প্রক্রিয়াকরণ চলছে ${match[1]}/${match[2]}`;

  match = key.match(/^enhance (\d+) photos?$/i);
  if (match) return `${match[1]}টি ছবিতে উন্নত সম্পাদনা করুন`;

  match = key.match(/^processing photo (\d+) of (\d+)\. keep this tab open until the batch finishes\.$/i);
  if (match) return `ছবি ${match[1]} প্রক্রিয়াকরণ চলছে, মোট ${match[2]}টির মধ্যে। কাজটি শেষ না হওয়া পর্যন্ত এই ট্যাবটি খোলা রাখুন।`;

  match = key.match(/^starting ai bulk editing for (\d+) photos\. each photo is processed separately to preserve its own identity and details\.$/i);
  if (match) return `${match[1]}টি ছবিতে এআই-এর মাধ্যমে একসঙ্গে সম্পাদনা শুরু হচ্ছে। প্রতিটি ছবির পরিচয় ও নিজস্ব বিবরণ ঠিক রাখতে ছবি আলাদাভাবে প্রক্রিয়াকরণ করা হচ্ছে।`;

  match = key.match(/^completed successfully: (\d+)\/(\d+) photos were ai edited\.$/i);
  if (match) return `সফলভাবে সম্পন্ন হয়েছে: ${match[1]}/${match[2]}টি ছবিতে এআই সম্পাদনা করা হয়েছে।`;

  match = key.match(/^bulk editing finished: (\d+) completed and (\d+) failed\. you can run the batch again after checking the failed photos\.$/i);
  if (match) return `একসঙ্গে সম্পাদনা শেষ হয়েছে: ${match[1]}টি সম্পন্ন এবং ${match[2]}টি ব্যর্থ হয়েছে। ব্যর্থ ছবিগুলো দেখে আবার ব্যাচটি চালাতে পারেন।`;

  match = key.match(/^retrying (.+) with the same selected ai tools\.\.\.$/i);
  if (match) return `${match[1]} ছবিতে একই নির্বাচিত এআই টুলগুলো দিয়ে আবার চেষ্টা করা হচ্ছে…`;

  match = key.match(/^(.+) was edited successfully\.$/i);
  if (match) return `${match[1]} ছবিটি সফলভাবে সম্পাদনা করা হয়েছে।`;

  match = key.match(/^retry failed for (.+): (.+)$/i);
  if (match) return `${match[1]} ছবিতে আবার চেষ্টা ব্যর্থ হয়েছে: ${match[2]}`;

  if (key.includes("non-image files were skipped") && key.includes("files over 15 mb were skipped")) {
    return "ছবির ফাইল নয় এমন ফাইল এবং ১৫ এমবির বেশি ফাইলগুলো বাদ দেওয়া হয়েছে।";
  }
  if (key.includes("non-image files were skipped")) {
    return "ছবির ফাইল নয় এমন ফাইলগুলো বাদ দেওয়া হয়েছে।";
  }
  if (key.includes("files over 15 mb were skipped")) {
    return "১৫ এমবির বেশি ফাইলগুলো বাদ দেওয়া হয়েছে।";
  }

  match = key.match(/^only (\d+) photos? can be kept in one batch\.$/i);
  if (match) return `একটি ব্যাচে সর্বোচ্চ ${match[1]}টি ছবি রাখা যাবে।`;

  match = key.match(/^settings for photo (\d+)$/i);
  if (match) return `${match[1]} নম্বর ছবির সেটিং`;

  match = key.match(/^add (\d+) or more photos$/i);
  if (match) return `${match[1]}টি বা তার বেশি ছবি যোগ করুন`;

  match = key.match(/^(\d+) photos? are ready for bulk editing\.$/i);
  if (match) return `${match[1]}টি ছবি একসঙ্গে সম্পাদনার জন্য প্রস্তুত।`;

  match = key.match(/^(.+) ai tools$/i);
  if (match) {
    const presetName = translateBulkPhotoText(match[1], locale);
    return `${presetName} এআই টুল`;
  }

  // Keep unknown backend/API messages untouched rather than inventing a translation.
  return source;
}

export function useBulkPhotoText() {
  const { locale } = useSebaLagbeToolsI18n();
  const t = useCallback(
    (value: string) => translateBulkPhotoText(value, locale),
    [locale],
  );
  return { locale, t };
}

export function BulkT({ children }: { children: ReactNode }) {
  const { t } = useBulkPhotoText();
  if (typeof children !== "string") return <>{children}</>;
  return <>{t(children)}</>;
}
