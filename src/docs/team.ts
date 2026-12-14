// Team data for the /docs team section. Edit here; photos go in public/team/ (any size, the page crops them).
// Fields left null are simply not shown: no placeholder text reaches the public page.
export interface TeamMember {
  name: string;
  roles: string[]; // roles in the application, shown in order
  email: string | null; // only set after the member agrees to publish it
  photo: string | null; // path under public/, e.g. "/team/ismail.jpg"
  published: boolean;
}

export const TEAM_NAME = 'Team DrawFix AI';

export const TEAM: TeamMember[] = [
  { name: 'Ismail H Hridoy', roles: ['Team Leader', 'Full Stack Developer', 'UI Designer'], email: null, photo: '/team/ismail-poster.jpg', published: true },
  { name: 'Alhin Arabia Tonu', roles: ['ML and Deep Learning Expert'], email: null, photo: '/team/alhin-poster.jpg', published: true },
  { name: 'Montasin Mamun', roles: ['AI/ML Expert'], email: null, photo: '/team/montasin-poster.jpg', published: true },
  { name: 'Barkat Ullah Shah Riyad', roles: ['Researcher'], email: null, photo: '/team/barkat-poster.jpg', published: true },
  { name: 'Arafat Islam', roles: ['Backend Developer'], email: null, photo: '/team/arafat-poster.jpg', published: true },
];
