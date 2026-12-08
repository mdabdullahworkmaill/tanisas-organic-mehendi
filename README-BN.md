# Tanisa's Organic Mehendi — ওয়েবসাইট প্রজেক্ট

এটি একটি মোবাইল-ফ্রেন্ডলি React + Vite ওয়েবসাইটের প্রথম সংস্করণ। এতে আছে:
- বাংলা/ইংরেজি ভাষা পরিবর্তন
- Product listing (Supabase থেকে)
- Shopping cart
- Guest checkout form
- Supabase `create_guest_order` RPC কল
- জেলা/উপজেলা অনুযায়ী ডেলিভারি জোন ও চার্জ
- Responsive premium green/cream design

## গুরুত্বপূর্ণ
এই প্রজেক্টে Supabase-এর **Project URL** এবং **anon public key** প্রয়োজন। `service_role` বা secret key কখনো এখানে বসাবে না।

## Supabase সেটআপ
1. Supabase Dashboard → Project Settings → API খুলো।
2. Project URL এবং anon/public key কপি করো।
3. প্রজেক্টের root-এ `.env.example` ফাইলের কপি করে `.env` নাম দাও।
4. `.env`-এ বসাও:
   - `VITE_SUPABASE_URL=তোমার Project URL`
   - `VITE_SUPABASE_ANON_KEY=তোমার anon public key`

## চালানোর নিয়ম
কম্পিউটারে:
1. Node.js ইনস্টল করো।
2. এই ফোল্ডারে terminal খুলে `npm install` চালাও।
3. `npm run dev` চালাও।
4. Publish করার আগে `npm run build` চালাও।

মোবাইল দিয়ে কাজ করলে GitHub-এ এই ZIP-এর ফাইলগুলো আপলোড করে কোনো browser-based React hosting/deployment service ব্যবহার করা যায়। `.env`-এর মান hosting provider-এর Environment Variables-এ সেট করতে হবে। Hosting provider অনুযায়ী ধাপ আলাদা হবে।

## বর্তমান সীমাবদ্ধতা
- WhatsApp লিংকে প্রকৃত ব্যবসার নম্বর বসানো হয়নি।
- bKash/Nagad/Card/Online Gateway-এর বাস্তব payment integration এখনো যুক্ত হয়নি। UI-তে পদ্ধতিগুলো দেখানো হলেও payment gateway connection ছাড়া সেগুলো দিয়ে টাকা নেওয়া যাবে না। আপাতত COD-ই পরীক্ষাযোগ্য।
- Admin dashboard ও role-based admin pages পরবর্তী ধাপে যোগ করতে হবে।
- Tracking lookup page/RPC পরবর্তী ধাপে যোগ করতে হবে।
- Product image upload/storage এবং বাস্তব product images পরবর্তী ধাপে যোগ করতে হবে।
- Product fallback data শুধু preview-এর জন্য; Supabase-এ product থাকলে সেটিই দেখাবে।
- Supabase-এ `product_images` relation-এর FK এবং select permission ঠিক থাকতে হবে; query error হলে relation select বাদ দিয়ে basic products select করতে হবে।

## নিরাপত্তা
- Frontend-এ কেবল anon public key।
- Admin permissions অবশ্যই Supabase Auth + RLS দিয়ে enforce করতে হবে; শুধু UI hide করলেই নিরাপত্তা হয় না।
- Guest checkout RPC-এর validation ও RLS policy production launch-এর আগে security review/test করতে হবে।
