# Термины, которые должна подтвердить Лариса Константиновна

Переводчик берёт узбекские термины из словаря `src/data/fidicGlossary.mjs`,
а словарь — только из уже опубликованного на bridgeconsult.uz и fidic.uz.
На этих сайтах одно и то же понятие местами названо по-разному — иногда даже
внутри одного fidic.uz. Модели нужен один вариант, иначе на лекции она будет
называть одно понятие то так, то эдак.

Пока выбрано так: сначала вариант bridgeconsult.uz, затем глоссария fidic.uz.
Отметьте правильный вариант. Если правильного нет — впишите свой.

| Понятие | Сейчас в словаре | Другой вариант на сайтах | Где встречается |
|---|---|---|---|
| Уведомление (Notice) | **xabarnoma** | bildirishnoma | xabarnoma — bridgeconsult.uz (23 раза), fidic.uz (22); bildirishnoma — fidic.uz (99), в т.ч. «Bildirishnomalar va kommunikatsiyalar» (Sub-Clause 1.3) |
| Совет по спорам (DAAB) | **nizolar kengashi** | nizolar bo‘yicha kengash | первый — bridgeconsult.uz; второй — глоссарий fidic.uz |
| Пресекательный срок (time-bar) | **qat’iy muddat** | 28 kunlik muddat | первый — bridgeconsult.uz; второй — глоссарий fidic.uz |
| Неустойка за просрочку (Delay Damages) | **kechikish uchun jarima** | kechikish uchun to‘lov | оба на fidic.uz: глоссарий и Sub-Clause 8.8 |
| Обеспечение исполнения (Performance Security) | **bajarilish ta’minoti** | ijro kafolati | оба на fidic.uz: глоссарий и Sub-Clause 4.2 |
| Исключительное событие (Exceptional Event) | **istisno hodisa** | favqulodda hodisa | оба на fidic.uz: глоссарий и Clause 18 |
| Приёмка (Taking-Over) | **qabul qilish** | ishni qabul qilish | первый — bridgeconsult.uz и глоссарий fidic.uz; второй — Sub-Clause 10.1 |
| Приостановка работ (Suspension) | **ishlarni to‘xtatib turish** | ishlarni to‘xtatish | первый — bridgeconsult.uz; второй — Sub-Clause 8.9 на fidic.uz |
| Программа работ (Programme) | **ishlar dasturi** | ish dasturi | первый — оба сайта; второй — Sub-Clause 8.3 на fidic.uz |
| DNP | **nuqsonlar xabar berish davri** (период уведомления о дефектах) | kafolat majburiyatlari davri (период гарантийных обязательств) | первый — глоссарий fidic.uz; второй — bridgeconsult.uz. Это разные русские названия одного периода; в словаре оба, английское DNP привязано к первому |
| Испытания при завершении | **yakunlashda sinovlar** | yakunlashdagi sinovlar | глоссарий и Clause 9 на fidic.uz |

## И весь словарь целиком

Узбекские тексты обоих сайтов не вычитывал носитель-юрист — справочник
пунктов fidic.uz сам так и помечен. Поэтому и остальные ~95 терминов стоит
один раз пройти глазами: `src/data/fidicGlossary.mjs`, колонка `uz`.

## Английские названия (поле `fidic`, добавлено 28.11.2026)

Нужны, когда лектор говорит по-английски или субтитры идут на английский.
Определённые термины взяты из текста FIDIC 2017 (Engineer, Employer,
Contractor, Sub-Clause, Interim Payment Certificate, Defects Notification
Period, Bill of Quantities, Site). Там, где у понятия в FIDIC нет
определённого термина, выбор мой — их стоит проверить в первую очередь:

| русский | выбрано | сомнение |
|---|---|---|
| протокол | minutes | или «minutes of meeting», если речь о совещаниях |
| согласование | approval | в FIDIC встречаются и «consent», и «No-objection» |
| доказательная база | supporting evidence | в гл. 20 — «supporting particulars» |
| проценты за несвоевременный платёж | financing charges | так в п. 14.8 FIDIC 2017; в 1999 — «financing charges» тоже |
| корректировка цены | price adjustment | в FIDIC — «Adjustments for Changes in Cost» |
| период гарантийных обязательств | defects liability period | термин FIDIC 1987; в 2017 — DNP |
| пункт / раздел | Sub-Clause / Clause | лекторы часто говорят «clause» про подпункт |

## Вторая часть словаря: 179 терминов (`src/data/fidicGlossaryExtra.mjs`, 30.11.2026)

Словарь доведён до 271 термина. В отличие от первых 92, эти пары не взяты
с сайтов: я составил их по тексту FIDIC 2017 (определения п. 1.1, названия
пунктов) и по лексике строительных контрактов в Узбекистане. Узбекскую
колонку вычитал Opus 5.5 (замечания — `tarjima-promo/v3-3d/cache/glossary_proofread.json`).
Из 28 его замечаний принято 9, остальные я отклонил: часть из них — ошибки
самой модели («isbot lukumi», Plant как «qurilish texnikasi»). Человеком
не проверено. Сначала стоит посмотреть строки, где мы с моделью разошлись:

| русский | в словаре | вариант модели | почему оставлено |
|---|---|---|---|
| письмо об акцепте | **aksept xati** | qabul qilish xati | «aksept» — слово ГК РУз (oferta va aksept); «qabul qilish» уже значит приёмку |
| технологическое оборудование (Plant) | **texnologik uskunalar** | qurilish texnikasi | Plant — то, что входит в состав Работ, а не техника Подрядчика |
| система управления качеством | **sifat menejmenti tizimi** | sifatni boshqarish tizimi | так названы узбекские стандарты по ISO 9001 |
| геодезическая разбивка | **geodezik rejalash** | rejalash | одно «rejalash» слишком общее |
| охрана труда и техника безопасности | **mehnat muhofazasi va xavfsizlik texnikasi** | salomatlik va mehnat xavfsizligi | привычное в Узбекистане название |
| базовый график | **bazaviy jadval** | bazaviy reja | «jadval» — как в «ish jadvali»; спорно |
| нарушение хода работ (disruption) | **ishlar maromining buzilishi** | ishlar uzilishi | «uzilish» — скорее перерыв, это ближе к приостановке |
| бремя доказывания | **isbotlash yuki** | isbot lukumi | второе — не узбекское слово |
| право Подрядчика приостановить работы | **…to‘xtatib turish huquqi** | …to‘xtatish huquqi | «to‘xtatib turish» уже принято в первой части |
| страхование гражданской ответственности | **fuqarolik javobgarligini sug‘urtalash** | uchinchi shaxslar javobgarligini… | так в законах РУз о страховании; модель ближе к FIDIC (third party) |
| расписка об окончательных расчётах | **hisob-kitoblar yakunlangani haqida tilxat** | yakuniy hisob-kitob xati | «tilxat» — обычное слово для расписки |
| ППР / журнал работ / совещание | **ishlarni bajarish loyihasi / …jurnali / ishlab chiqarish yig‘ilishi** | ishni bajarish usuli / maydon jurnali / maydon yig‘ilishi | официальные названия из ШНК; варианты модели — перевод английского |
| смета, сметная стоимость | **smeta, smeta qiymati** | baholanish… | «smeta» — обычное слово узбекских норм |
