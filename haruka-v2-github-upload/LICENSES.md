# Third-Party Licenses & Open-Source Attribution

All third-party vocabularies, APIs, fonts, and icons used in this application are commercially licensed or open-source compliant:

## 1. Vocabulary Datasets (5 Languages)
- **Japanese (`public/data/vocab-ja.json`, 2,250 entries):** Derived from EDRDG JMdict / EDICT & open JLPT word lists — **CC BY-SA 4.0** (https://www.edrdg.org/wiki/index.php/JMdict-EDICT_Dictionary_Project). Derivative vocabulary JSON data is shared under the same CC BY-SA 4.0 terms.
- **Chinese (`public/data/vocab-zh.json`, 2,100 entries):** Derived from MDBG CC-CEDICT & open HSK word lists — **CC BY-SA 4.0** (https://cc-cedict.org/wiki/). Derivative vocabulary JSON data is shared under the same CC BY-SA 4.0 terms.
- **English, Spanish, Korean (`public/data/vocab-en.json`, `vocab-es.json`, `vocab-ko.json`, 4,200 entries):** Derived from Hermit Dave FrequencyWords (OpenSubtitles public word frequency statistics) — **MIT / CC BY-SA 4.0** (https://github.com/hermitdave/FrequencyWords).

## 2. Trademark Disclaimer
- OPIc, IELTS, JLPT, HSKK, DELE, and TOPIK are registered trademarks of their respective organizations. Certification practice modes are independent AI conversation exercises and are not affiliated with or endorsed by any testing body.

## 3. Speech Synthesis (TTS) & Speech Recognition (STT)
- **Google Cloud Text-to-Speech API** (`Chirp3-HD` / `WaveNet`): Official Google Cloud commercial API.
- **Alibaba Cloud DashScope `Qwen3-TTS Flash` API**: Official Alibaba Cloud commercial API.
- **Groq Cloud Whisper (`whisper-large-v3-turbo`)**: Official Groq Cloud API (OpenAI Whisper, Apache 2.0).
- **Device Native Web Speech API**: Built-in browser/OS speech engine on user's device.
- **Unofficial Endpoints Disabled:** Unofficial consumer endpoints (Edge Read Aloud WebSocket & Google Translate `translate_tts`) are disabled by default (`ALLOW_UNOFFICIAL_TTS !== '1'`).

## 4. Fonts & Icons
- **Pretendard** & **Noto Sans JP**: SIL Open Font License 1.1 (Commercial-free).
- **Inline Minimal SVG Icons**: Lucide-style 1.75px stroke SVGs (ISC-compatible, commercial-free).

