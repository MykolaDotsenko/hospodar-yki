# Architecture research — рішення й технічні обмеження

**R11 offline data integrity (28.10.2026):** [full 15-source critically bounded official technical review, real LEARN/EXAM storage audit, 27 proposed failure cases and 20 acceptance gates](r11-offline-integrity-resilience-2026-10.md). [No-write V1 LEARN migration preflight](../../app/r11-legacy-migration-preflight.mjs) + [22 Node tests](../../app/tests/r11-legacy-migration-preflight.test.mjs). Tests detect current readState filter/truncation risks and protect backup, but **NO V1→V2 migration, no Android binary, no complete offline 4GB assets, no physical power-loss testing or Finnish language outcomes**.

Файли в цій папці містять **машинозчитувані архітектурні дослідження**, які відповідають нормативним ADR:

- [architecture-decision-v1.json](architecture-decision-v1.json) — оптимальний Web-стек і модульна архітектура;
- [android-game-distribution-v1.json](android-game-distribution-v1.json) — Android, 2D, asset delivery та офлайн;
- [reliability-architecture-adr-v1.json](reliability-architecture-adr-v1.json) — надійність, транзакції та відновлення стану.

**Нормативні рішення:** [ADR-022](../../docs/22-optimal-stack-and-architecture-adr-2026-10.md), [ADR-023](../../docs/23-android-offline-game-and-3gb-media-architecture.md), [ADR-024](../../docs/24-reliability-hardened-architecture-web-android.md) та [ADR-027](../../docs/27-stack-architecture-compatibility-and-implementation-gates.md). Пізніший ADR-024 замінює ранню ідею Android IndexedDB: Web — IndexedDB/Dexie, Android — Room/SQLite.

Це **проєктні рішення**, а не доказ готового APK/AAB, 3GB PAD або працездатності Phaser. Статус коду й тестів — у [roadmap](../../docs/25-implementation-vertical-slice-roadmap.md).

**External checking services (19.12.2026):** [survey of 12 services that handle Finnish — on-device Voikko/Whisper vs cloud Azure/Google, privacy, licences, DigiTala L2 evidence](external-checking-services-2026-12.md). Desk research only; nothing integrated. Voikko and on-device Whisper are EXPERIMENT (after licence review / size check); cloud services RECHECK (consent, DPA, EU region); automatic writing grades REJECT. Never a YKI level.
