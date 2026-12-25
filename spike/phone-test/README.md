# Phone test (throwaway)

Checks that iPhone recording works before the real app is built.

On your computer, with Node 22 installed and the phone on the same Wi-Fi:

```bash
git clone -b claude/dazzling-bell-qskl4c https://github.com/Bethinkin/Product-Advisor.git
cd Product-Advisor/spike/phone-test
npm install
npx expo start
```

Install **Expo Go** from the App Store, then scan the QR code with the iPhone Camera.

If Expo Go says the project needs a different SDK, note the number it supports. This project uses SDK 58.
