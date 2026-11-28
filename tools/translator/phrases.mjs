// Фразы для замеров переводчика — в том виде, в каком их отдаёт распознавание
// Chrome: строчными, без пунктуации, с искажёнными английскими терминами, с
// оборванной фразой и с междометием.
//
// Каждая: [фраза, английские слова, которые должны остаться в переводе
// на узбекский или русский как есть].
//
// Узбекские фразы написал не носитель языка — это входы для проверки, а не
// образцы перевода. Апостроф в o‘, g‘ местами нарочно потерян: так их
// пишет распознавание.

export const PHRASES = {
  ru: [
    ['сегодня мы разбираем порядок претензий подрядчика по контракту фидик', ['FIDIC']],
    ['по пункту 20.1 уведомление о претензии подаётся в течение 28 дней', []],
    ['если подрядчик пропустил этот срок он теряет право на продление срока и дополнительные затраты', []],
    ['инженер обязан рассмотреть претензию и принять определение по пункту 3.7', []],
    ['определение инженера должно быть нейтральным даже если его назначил заказчик', []],
    ['теперь поговорим о вариэйшн то есть об изменениях', ['Variation']],
    ['изменение может инициировать только инженер своим указанием', []],
    ['подрядчик вправе запросить продление срока завершения если задержка произошла по вине заказчика', []],
    ['очень важно вести текущие записи на площадке каждый день', []],
    ['без доказательной базы ни один клейм не выдержит проверки в дааб', ['Claim', 'DAAB']],
    ['промежуточный платёжный сертификат инженер выдаёт в течение 28 дней после получения заявления', []],
    ['за несвоевременный платёж подрядчик получает проценты по пункту 14.8', []],
    ['удержания возвращаются двумя половинами первая после приёмки вторая после периода гарантийных обязательств', []],
    ['банковская гарантия должна действовать до выдачи сертификата исполнения', []],
    ['авансовый платёж погашается из промежуточных платежей', []],
    ['если заказчик не платит подрядчик может приостановить работы но только после уведомления', []],
    ['расторжение контракта это крайняя мера', []],
    ['споры сначала идут в совет по спорам и только потом в арбитраж', []],
    ['уведомление о несогласии нужно подать в течение 28 дней', []],
    ['исключительное событие это то что раньше называлось форс мажор', []],
    ['непредвиденные условия на площадке дают право и на время и на деньги', []],
    ['в ведомости объёмов стоимость определяется по фактически выполненным объёмам', []],
    ['условная сумма расходуется только по указанию инженера', []],
    ['неустойка за просрочку ограничена максимальной суммой', []],
    ['в итоговом расчёте подрядчик должен заявить все свои требования', []],
    ['программа работ это не просто график это договорной документ', []],
    ['так ну вот', []],
    ['подрядчик направил уведомление но инженер', []],
    ['иписи за март до сих пор не подписан', ['IPC']],
    ['в красной книге проектирует заказчик а в жёлтой подрядчик', ['Red Book', 'Yellow Book']],
  ],
  en: [
    ['today we will look at how the contractor makes a claim under fidic', ['FIDIC']],
    ['under sub-clause 20.2 the notice of claim must be given within 28 days', []],
    ['if the contractor misses this deadline he loses his entitlement to an extension of time', []],
    ['the engineer shall make a determination under sub-clause 3.7', []],
    ['the engineer must act neutrally even though he is appointed by the employer', []],
    ['a variation can only be instructed by the engineer', []],
    ['the contractor is not entitled to additional payment unless he gives notice', []],
    ['keep contemporary records on site every single day', []],
    ['the interim payment certificate is issued within 28 days of receiving the statement', []],
    ['if the employer does not pay the contractor may suspend the works after giving 21 days notice', []],
    ['disputes go first to the daab and only then to arbitration', ['DAAB']],
    ['a notice of dissatisfaction has to be given within 28 days', []],
    ['exceptional events used to be called force majeure', []],
    ['delay damages are capped at 10 percent of the accepted contract amount', []],
    ['the taking over certificate starts the defects notification period', []],
    ['in the red book the employer designs and in the yellow book the contractor does', ['Red Book', 'Yellow Book']],
    ['so um yeah', []],
    ['the contractor sent a notice but the engineer', []],
    ['retention money is released in two halves', []],
    ['the performance security must remain valid until the performance certificate is issued', []],
  ],
  uz: [
    ["bugun fidic shartnomasi bo'yicha pudratchining da'volarini ko'rib chiqamiz", ['FIDIC']],
    ["20.1 bandga ko'ra da'vo to'g'risidagi xabarnoma 28 kun ichida beriladi", []],
    ["agar pudratchi bu muddatni o'tkazib yuborsa muddatni uzaytirish huquqini yo'qotadi", []],
    ["muhandis da'voni ko'rib chiqib 3.7 band bo'yicha qaror qabul qilishi shart", []],
    ["o'zgartirishni faqat muhandis ko'rsatma bilan boshlashi mumkin", []],
    ['qurilish maydonida har kuni joriy yozuvlarni yuritish juda muhim', []],
    ["oraliq to'lov sertifikati arizani olgandan keyin 28 kun ichida beriladi", []],
    ["buyurtmachi to'lamasa pudratchi xabarnomadan keyin ishlarni toxtatib turishi mumkin", []],
    ['nizolar avval nizolar kengashiga keyin esa arbitrajga boriladi', []],
    ['kechikish uchun jarima maksimal summa bilan cheklangan', []],
    ['qabul qilish dalolatnomasidan keyin nuqsonlar xabar berish davri boshlanadi', []],
    ['bank kafolati bajarilish sertifikati berilgunga qadar amal qilishi kerak', []],
    ["xo'sh endi", []],
    ['pudratchi xabarnoma yubordi lekin muhandis', []],
    ["dalillar bazasisiz hech bir claim daab da o'tmaydi", ['Claim', 'DAAB']],
  ],
};
