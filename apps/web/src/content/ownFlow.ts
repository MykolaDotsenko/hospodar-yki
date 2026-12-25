/**
 * How the thoughts of the own text hold together (R04-T02, writing-revision): what the learner can say about a sentence that
 * a reader would stop at, and the Finnish words for exactly that. The relation comes first, the word after it: more joining
 * words do not make a better text, and a short plain sentence is a good sentence.
 */
export interface FlowRelation { id: string; name_uk: string; words_fi: readonly string[]; tip_uk: string; example: { fi: string; uk: string } | null; set: string | null }
export const FLOW_RELATIONS: readonly FlowRelation[] = [
  { id: "reason", name_uk: "Пояснює, чому", words_fi: ["koska", "sillä"], tip_uk: "Назви причину словом: речення з «sillä» завжди друге, з «koska» може стояти й першим.",
    example: { fi: "Jäimme kotiin, sillä ulkona satoi.", uk: "Ми лишилися вдома, бо надворі дощило." }, set: "li-syy" },
  { id: "result", name_uk: "Каже, що з цього вийшло", words_fi: ["siksi", "joten"], tip_uk: "Наслідок починає нове речення з «siksi» або йде після коми з «joten».",
    example: { fi: "Bussi ei tullut. Siksi myöhästyimme.", uk: "Автобус не приїхав. Тому ми запізнилися." }, set: "li-syy" },
  { id: "against", name_uk: "Каже протилежне", words_fi: ["mutta", "vaikka", "kuitenkin", "silti"], tip_uk: "Без такого слова читач подумає, що ти суперечиш собі.",
    example: { fi: "Huone on pieni, mutta viihdymme siellä.", uk: "Кімната маленька, але нам там добре." }, set: "li-vaikka" },
  { id: "time", name_uk: "Сталося раніше або потім", words_fi: ["ensin", "sen jälkeen", "ennen sitä", "kun"], tip_uk: "Покажи порядок: що було спершу, а що потім.",
    example: { fi: "Söimme aamiaisen. Sen jälkeen lähdimme rannalle.", uk: "Ми поснідали. Після цього пішли на пляж." }, set: "li-aika" },
  { id: "detail", name_uk: "Дає приклад або подробицю", words_fi: ["esimerkiksi", "joka"], tip_uk: "Скажи, до чого ця подробиця: приєднай її до слова, яке вона пояснює.",
    example: { fi: "Meillä on naapuri, joka soittaa pianoa.", uk: "У нас є сусід, який грає на піаніно." }, set: "li-joka" },
  { id: "more", name_uk: "Додає ще одну причину чи думку", words_fi: ["lisäksi", "myös", "toinen syy on"], tip_uk: "Дай читачеві знак, що це ще один пункт того самого.",
    example: { fi: "Matka on lyhyt. Lisäksi se on halpa.", uk: "Поїздка коротка. До того ж вона дешева." }, set: "li-sekoitus-mielipide" },
  { id: "new", name_uk: "Починає нову тему", words_fi: ["vielä yksi asia"], tip_uk: "Почни з нового рядка або назви тему, щоб читач не шукав зв'язку.",
    example: { fi: "Vielä yksi asia: kuka tuo avaimet?", uk: "І ще одне: хто принесе ключі?" }, set: null },
  { id: "extra", name_uk: "Без нього можна обійтися", words_fi: [], tip_uk: "Прибери його й прочитай текст ще раз. Якщо нічого не бракує, воно було зайве.", example: null, set: null },
  { id: "clear", name_uk: "Читач і так зрозуміє", words_fi: [], tip_uk: "Тоді нічого не змінюй. Коротке речення — теж добре речення.", example: null, set: null },
];
/** Fewer sentences than this have no course of thought to follow. */
export const FLOW_LEAST = 4;
