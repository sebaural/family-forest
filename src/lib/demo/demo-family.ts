import type { Gender, RelType } from "@prisma/client";

/**
 * The live demo's sample tree: an invented family, matching the names and years
 * in the home page's hero animation (HeroTreeAnimation.tsx).
 */

export const DEMO_TREE_ID = "demo";
export const DEMO_TREE_NAME = "The Miller family";
export const DEMO_USER_ID = "demo-user";
/** The person shown as the visitor. */
export const DEMO_SELF_ID = "sofia";

export interface DemoPerson {
  id: string;
  firstName: string;
  lastName: string;
  gender: Gender;
  /** "YYYY-MM-DD" */
  born: string;
  died?: string;
  birthPlace?: string;
  bio?: string;
}

export const DEMO_PEOPLE: DemoPerson[] = [
  {
    id: "thomas",
    firstName: "Thomas",
    lastName: "Miller",
    gender: "MALE",
    born: "1920-03-14",
    died: "1990-11-02",
    birthPlace: "Cork, Ireland",
    bio: "Carpenter. Built the kitchen table the family still eats at every Christmas.",
  },
  {
    id: "rosa",
    firstName: "Rosa",
    lastName: "Garcia",
    gender: "FEMALE",
    born: "1924-08-21",
    died: "2001-04-17",
    birthPlace: "Seville, Spain",
    bio: "Seamstress and keeper of the family recipes. Met Thomas at a harvest dance.",
  },
  {
    id: "walter",
    firstName: "Walter",
    lastName: "Bennett",
    gender: "MALE",
    born: "1918-01-09",
    died: "1987-06-30",
    birthPlace: "York, England",
    bio: "Railway signalman for 41 years.",
  },
  {
    id: "edith",
    firstName: "Edith",
    lastName: "Clarke",
    gender: "FEMALE",
    born: "1922-05-27",
    died: "2010-09-12",
    birthPlace: "Leeds, England",
    bio: "Schoolteacher. Wrote a letter to every grandchild on their birthday.",
  },
  {
    id: "james",
    firstName: "James",
    lastName: "Bennett",
    gender: "MALE",
    born: "1948-10-05",
    birthPlace: "York, England",
    bio: "Retired engineer who is digitising the family photo albums.",
  },
  {
    id: "anna",
    firstName: "Anna",
    lastName: "Miller",
    gender: "FEMALE",
    born: "1950-02-18",
    birthPlace: "Dublin, Ireland",
    bio: "Botanist. Started this tree from a box of her mother's letters.",
  },
  {
    id: "robert",
    firstName: "Robert",
    lastName: "Miller",
    gender: "MALE",
    born: "1953-07-11",
    died: "2019-01-23",
    birthPlace: "Dublin, Ireland",
    bio: "Jazz trumpeter, and everyone's favourite uncle.",
  },
  {
    id: "linda",
    firstName: "Linda",
    lastName: "Novak",
    gender: "FEMALE",
    born: "1955-12-03",
    birthPlace: "Brno, Czechia",
  },
  {
    id: "carol",
    firstName: "Carol",
    lastName: "Hughes",
    gender: "FEMALE",
    born: "1954-04-30",
    birthPlace: "Cardiff, Wales",
    bio: "Sang in Robert's first band. They married young and stayed friends after the divorce.",
  },
  {
    id: "daniel",
    firstName: "Daniel",
    lastName: "Bennett",
    gender: "MALE",
    born: "1979-04-08",
    birthPlace: "London, England",
  },
  {
    id: "priya",
    firstName: "Priya",
    lastName: "Shah",
    gender: "FEMALE",
    born: "1981-09-15",
    birthPlace: "Leicester, England",
  },
  {
    id: "sofia",
    firstName: "Sofia",
    lastName: "Bennett",
    gender: "FEMALE",
    born: "1982-06-25",
    birthPlace: "London, England",
    bio: "In this demo, Sofia is you. Open anyone's card to edit them or add a relative.",
  },
  {
    id: "marco",
    firstName: "Marco",
    lastName: "Rossi",
    gender: "MALE",
    born: "1980-11-19",
    birthPlace: "Turin, Italy",
  },
  {
    id: "laura",
    firstName: "Laura",
    lastName: "Miller",
    gender: "FEMALE",
    born: "1984-03-30",
    birthPlace: "Prague, Czechia",
  },
  {
    id: "maya",
    firstName: "Maya",
    lastName: "Bennett",
    gender: "FEMALE",
    born: "2010-08-02",
    birthPlace: "London, England",
  },
  {
    id: "emma",
    firstName: "Emma",
    lastName: "Rossi",
    gender: "FEMALE",
    born: "2012-05-16",
    birthPlace: "Bristol, England",
  },
  {
    id: "leo",
    firstName: "Leo",
    lastName: "Rossi",
    gender: "MALE",
    born: "2015-10-28",
    birthPlace: "Bristol, England",
  },
];

/** [type, from, to]; for PARENT_CHILD, from is the parent. */
export const DEMO_LINKS: [RelType, string, string][] = [
  ["SPOUSE", "thomas", "rosa"],
  ["SPOUSE", "walter", "edith"],
  ["SPOUSE", "james", "anna"],
  ["SPOUSE", "robert", "linda"],
  ["DIVORCED", "robert", "carol"],
  ["SPOUSE", "daniel", "priya"],
  ["PARTNER", "marco", "sofia"],
  ...parents(["thomas", "rosa"], ["anna", "robert"]),
  ...parents(["walter", "edith"], ["james"]),
  ...parents(["james", "anna"], ["daniel", "sofia"]),
  ...parents(["robert", "linda"], ["laura"]),
  ...parents(["daniel", "priya"], ["maya"]),
  ...parents(["marco", "sofia"], ["emma", "leo"]),
];

function parents(couple: string[], children: string[]): [RelType, string, string][] {
  return couple.flatMap((parent) =>
    children.map((child): [RelType, string, string] => ["PARENT_CHILD", parent, child]),
  );
}
