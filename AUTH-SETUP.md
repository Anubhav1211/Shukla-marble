# Shukla Marble — Asli Lock (Firebase Auth + UID Rules) Setup

Project: `shukla-marble-336b2` (website ke firebaseConfig se)
Website: https://anubhav1211.github.io/Shukla-marble/

> ⚠️ **Order ulta mat karna.** Rules sabse **baad** mein publish honge.
> Rules pehle laga diye to bina-login wali purani website ka data load/save band ho jayega.

## Sahi order

### 1. Backup lo (sabse pehle)
Firebase Console → project `shukla-marble-336b2` → Realtime Database → Data → ⋮ → **Export JSON**.
File ko safe jagah rakho. Ye backup rules badalne se pehle ka hai.

### 2. Email/Password login on karo
Firebase Console → Authentication → Sign-in method → **Email/Password** → Enable → Save.
Public sign-up website mein hai hi nahi — sirf console se bana admin user login kar sakta hai.

### 3. Sirf ek admin user banao
Authentication → Users → **Add user** → Anubhav ka admin email + ek mazboot password
(password chat/file mein kahin mat likho — sirf console mein set karo).
User banne ke baad uski **UID** note karo (Users list mein dikhti hai; UID secret nahi hai).

### 4. Login patch merge karo aur live test karo
Ye branch (`feature/firebase-auth-login`) merge karke GitHub Pages par live hone do.
Phir website kholo:
- Login screen aani chahiye, hisaab/attendance **nahi** dikhna chahiye.
- Admin email/password se login karo — saara data normal aana chahiye, hazri/hisaab chal raha ho.
- Page refresh karo — dobara login nahi maangna chahiye (session device par rehta hai).

Is step par database rules abhi purane (khule) hain, isliye login test bina risk ke hota hai.

### 5. UID-only rules publish karo
Realtime Database → Rules → `database.rules.json` ka content paste karo,
`YOUR_ADMIN_UID` ki jagah step 3 wali asli UID daalo → **Publish**.

```json
{
  "rules": {
    ".read": "auth !== null && auth.uid === 'YOUR_ADMIN_UID'",
    ".write": "auth !== null && auth.uid === 'YOUR_ADMIN_UID'",
    "companies": {
      "$company": {
        "settings": {
          "adminPin": { ".validate": false }
        }
      }
    }
  }
}
```

`adminPin` par `.validate: false` purane PIN ko database mein dobara likhne se rokta hai
(PIN system website se hat chuka hai; purana PIN data console se manually delete kar sakte ho:
Data → companies → shukla123 → settings → adminPin → delete).

### 6. Dono taraf test karo
1. **Logged-in:** website par login karke hazri/hisaab kholo, ek chhoti entry save karke dekho.
2. **Logged-out:** Logout karo — sirf login screen dikhni chahiye, koi data nahi.
3. **Incognito/private window:** website kholo — login screen hi aaye.
4. **Direct database address** incognito mein kholo:
   `https://shukla-marble-336b2-default-rtdb.asia-southeast1.firebasedatabase.app/companies.json`
   → **Permission denied** aana chahiye.
5. Firebase ke insecure-rules alert emails rukne chahiye.

## Rollback (kuch gadbad ho to)
- Rules ki wajah se data band ho jaye to Console → Rules mein purane rules wapas publish karo
  (step 1 ke backup se pehle wale rules note kar lena), website turant purani haalat mein aa jayegi.
- Login patch mein dikkat ho to GitHub par merge commit revert karo; data ko kuch nahi hoga.
- Data kharab ho jaye to step 1 wala Export JSON ya website ke Backup Center se restore karo.

## Roz ka use
- Ek baar login ke baad session device par bana rehta hai; roz login nahi karna padega.
- Header mein email + Logout button dikhta hai. Logout par data screen se hat jata hai aur
  phone cache saaf ho jata hai; sync pending entry ho to logout se pehle warning aati hai
  aur wo entry agle login par sync ho jati hai.
- Password bhool jao to login screen par "Password bhool gaye?" se reset email bhej sakte ho.
- Muse ko hazri daalne ke liye bhi logged-in session chahiye hoga — password chat mein kabhi mat bhejna,
  secure tareeke se ek baar login karwa dena, session browser mein rahega.
