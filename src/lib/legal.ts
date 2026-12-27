export interface LegalDoc {
  id: string
  title: string
  short: string
  provider?: boolean
  sections: [title: string, parts: (string | string[])[]][]
}

export const LEGAL_VERSION = '0.1'

export const PROVIDER = {
  name: 'GOTTI-OFFICIAL s.r.o.',
  address: 'Werferova 6, 040 11 Košice - mestská časť Juh, Slovenská republika',
  ico: '54677661',
  vat: 'SK2121753469',
  email: 'info@xxx.xxx',
}

const contact = `Napíšte na ${PROVIDER.email} alebo poštou na adresu ${PROVIDER.address}.`

export const LEGAL: LegalDoc[] = [
  {
    id: 'prevadzkovatel', title: 'Prevádzkovateľ', short: 'Kto aplikáciu poskytuje a ako ho zastihnete',
    provider: true, sections: [],
  },
  {
    id: 'sukromie', title: 'Ochrana osobných údajov', short: 'Aké údaje máme, prečo a ako dlho',
    sections: [
      ['Kto za údaje zodpovedá', [`Za údaje vášho účtu a objednávok zodpovedá ${PROVIDER.name}, IČO ${PROVIDER.ico}. ${contact}`, 'Pri dokladoch a mzdách vašej firmy ste zodpovední vy. My ich spracúvame pre vás podľa zmluvy o spracúvaní osobných údajov.']],
      ['Účet a účtovníctvo', [['Meno, e-mail a telefón, aby ste sa mohli prihlásiť a aby sme vám vedeli napísať.', 'Údaje firmy a posledné 4 číslice firemnej karty, aby sa doklad zaradil správne.', 'Doklady a údaje na nich, aby sa dali zaúčtovať.', 'Správy medzi vami a účtovníčkou.'], 'Dôvodom je zmluva s vami a povinnosti, ktoré účtovníctvu a daniam ukladá zákon.']],
      ['Mzdy a zamestnanci', [['Meno, rodné číslo, číslo účtu, druh zmluvy a mzda zamestnanca.', 'Odpracované dni, dovolenka, nemoc a odmeny.'], 'Tieto údaje potrebujeme na výpočet mzdy a na prihlásenie do poisťovní. Rodné číslo a číslo účtu sú v aplikácii zakryté a každé zobrazenie sa zapíše. Pri nemoci zadávajte len počet dní, nikdy nie diagnózu.']],
      ['Objednávky služieb', ['Meno, kontakt, údaje na faktúru, podklady k službe a číslo objednávky. Dôvodom je zmluva, ktorú uzavriete objednávkou.']],
      ['Komu údaje odovzdávame', [['Úradom a poisťovniam, keď to ukladá zákon.', 'Dodávateľom, ktorí nám zabezpečujú prevádzku aplikácie, e-maily, SMS a rozpoznávanie dokladov. Ich zoznam doplníme pred spustením.'], 'Údaje nepredávame a nepoužívame na reklamu.']],
      ['Ako dlho ich máme', [['Účtovné doklady počas doby, ktorú ukladá zákon. Spravidla je to 10 rokov.', 'Mzdové údaje počas doby, ktorú ukladajú mzdové a dôchodkové predpisy.', 'Prihlasovacie údaje a správy do zrušenia účtu.']]],
      ['Vaše práva', [['Pozrieť si a stiahnuť svoje údaje.', 'Opraviť, čo nesedí.', 'Požiadať o vymazanie alebo obmedzenie.', 'Namietať proti spracúvaniu.', 'Podať sťažnosť na Úrad na ochranu osobných údajov Slovenskej republiky.'], 'Údaje si stiahnete a o zrušenie účtu požiadate v časti Účet.']],
    ],
  },
  {
    id: 'spracuvanie', title: 'Zmluva o spracúvaní osobných údajov', short: 'Pre firmy, ktorým vedieme účtovníctvo alebo mzdy',
    sections: [
      ['Kto ju uzatvára', [`Vaša firma ako prevádzkovateľ a ${PROVIDER.name} ako sprostredkovateľ podľa článku 28 nariadenia GDPR.`]],
      ['Čo spracúvame', ['Údaje na dokladoch, údaje vašich obchodných partnerov a kontakty. Robíme to preto, aby sme viedli vaše účtovníctvo, a len počas trvania spolupráce a zákonnej archivácie.']],
      ['K čomu sa zaväzujeme', [['Údaje spracúvame len podľa vašich pokynov a zákona.', 'Prístup k nim majú len osoby viazané mlčanlivosťou.', 'Chránime ich prihlásením s kódom, šifrovaným prenosom a zápisom prístupov.', 'Únik údajov vám oznámime bez zbytočného odkladu.', 'Pomôžeme vám, keď si niekto uplatní svoje práva.', 'Po skončení údaje vrátime alebo vymažeme, okrem tých, ktoré musíme archivovať.', 'Umožníme vám overiť, že to dodržiavame.']]],
      ['Ďalší dodávatelia', ['Súhlasíte s tým, že využívame dodávateľov hostingu, e-mailov, SMS a rozpoznávania dokladov. O zmene vám dáme vedieť vopred a môžete proti nej namietať.']],
      ['Príloha: mzdy', ['Platí pre firmy so zamestnancami.', ['Koho sa týka: zamestnanci, dohodári a ich rodinní príslušníci pri daňových úľavách.', 'Aké údaje: rodné číslo, číslo účtu, mzda, poisťovňa, dochádzka a počet dní nemoci.', 'Ako ich chránime navyše: sú zakryté a každé zobrazenie sa zapíše.']]],
    ],
  },
  {
    id: 'podmienky', title: 'Podmienky používania', short: 'Pravidlá pre stálych klientov',
    sections: [
      ['Na čo aplikácia slúži', ['Posielate cez ňu doklady a mzdové podklady účtovníčke a vidíte, v akom sú stave. Aplikácia nenahrádza zmluvu o vedení účtovníctva.']],
      ['Váš účet', [['Účet vzniká na pozvánku od účtovníčky.', 'Kód na prihlásenie nikomu nedávajte.', 'Účtovníčka môže váš účet otvoriť, aby vám pomohla. Dostanete o tom oznámenie.']]],
      ['Doklady a termíny', [['Doklady nahrávajte čitateľné a úplné, do termínu uvedeného na prehľade.', 'Po termíne dostanete poradové číslo a môže sa účtovať poplatok, ktorý vidíte vopred.', 'Odoslaný doklad môže upraviť alebo zmazať len účtovníčka.', 'Nového zamestnanca nahláste vždy skôr, ako začne pracovať.']]],
      ['Za čo zodpovedá kto', ['Vy zodpovedáte za správnosť a úplnosť podkladov. Účtovníčka zodpovedá za ich správne spracovanie. Údaje, ktoré predvyplnila AI, treba vždy skontrolovať.']],
      ['Ukončenie', ['O zrušenie účtu môžete požiadať kedykoľvek v časti Účet. Účtovné doklady sa archivujú podľa zákona.']],
    ],
  },
  {
    id: 'obchodne', title: 'Obchodné podmienky', short: 'Jednorazové služby, platba, reklamácie a spory',
    sections: [
      ['Predávajúci', [`${PROVIDER.name}, IČO ${PROVIDER.ico}, ${PROVIDER.address}, ${PROVIDER.email}.`]],
      ['Objednávka a platba', ['Zmluva vznikne, keď objednávku odošlete tlačidlom s povinnosťou platby a my ju potvrdíme e-mailom. Cena pri objednávke je konečná.']],
      ['Dodanie', ['Lehota je pri každej službe a začína plynúť, keď dodáte všetky podklady. Hotové súbory nájdete pri objednávke.']],
      ['Odstúpenie od zmluvy', ['Ak nakupujete ako spotrebiteľ, môžete odstúpiť do 14 dní od objednania bez uvedenia dôvodu.', ['Urobíte to na stránke Odstúpiť od zmluvy, aj bez prihlásenia. Odkaz je dole na každej stránke služieb.', 'Dátum a čas odstúpenia vám potvrdíme e-mailom.', 'Peniaze vrátime do 14 dní rovnakým spôsobom, akým ste platili.', 'Ak ste požiadali o začatie práce pred uplynutím 14 dní, zaplatíte pomernú časť za to, čo sme už urobili. Po úplnom dodaní služby právo na odstúpenie zaniká.']]],
      ['Reklamácia', [`Chybu v službe nahláste na ${PROVIDER.email}. Potvrdíme vám prijatie a napíšeme, ako a dokedy ju vyriešime.`]],
      ['Riešenie sporov', ['Ak s vybavením nie ste spokojní, požiadajte nás najprv o nápravu. Ak ju odmietneme alebo do 30 dní neodpovieme, môžete podať návrh na alternatívne riešenie sporu, napríklad Slovenskej obchodnej inšpekcii. Týka sa to len spotrebiteľov.']],
    ],
  },
  {
    id: 'cookies', title: 'Cookies', short: 'Ukladáme len to, čo aplikácia potrebuje',
    sections: [
      ['Čo ukladáme', [['Prihlásenie a rozpracovanú objednávku.', 'Veľkosť písma, tmavý vzhľad a farby.', 'Čas poslednej aktivity, aby sme vás vedeli odhlásiť.'], 'Všetko zostáva vo vašom prehliadači a bez toho by aplikácia nefungovala. Preto sa na súhlas nepýtame.']],
      ['Čo neukladáme', ['Žiadne reklamné ani sledovacie cookies. Ak by sme niekedy pridali meranie návštevnosti, najprv sa vás opýtame.']],
    ],
  },
  {
    id: 'ai', title: 'Umelá inteligencia', short: 'Kde pomáha a čo treba skontrolovať',
    sections: [
      ['Na čo ju používame', ['AI prečíta fotku dokladu a predvyplní partnera, číslo, dátum a sumu. Pri takých údajoch to vždy napíšeme.']],
      ['Čo nerobí', ['Nič sama nezaúčtuje, neodošle ani o vás nerozhoduje. Údaje kontrolujete vy a potom účtovníčka.']],
      ['Môže sa pomýliť', ['Najmä pri nečitateľnom bločku. Pred uložením údaje porovnajte s dokladom.']],
      ['V tejto ukážke', ['Rozpoznávanie je zatiaľ len predvádzané na vzorových bločkoch. Dodávateľa AI doplníme pred spustením.']],
    ],
  },
]
