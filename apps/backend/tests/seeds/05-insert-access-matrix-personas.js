import {
  createUser,
  TEST_USER_PASSWORD_HASH,
  TEST_USER_SALT,
} from '../test-utils.ts';

const FILIGRAN_ID = 'ba091095-418f-4b4f-b150-6c9295e232c4';
const BYPASS_ROLE_ID = '6b632cf2-9105-46ec-a463-ad59ab58c770';

const uuid = (suffix) => `acce5500-0000-4000-8000-${suffix}`;

const FILIGRAN_MEMBERS = [
  { suffix: '000000000001', name: 'filigran-member' },
  { suffix: '000000000002', name: 'service-stranger' },
  { suffix: '000000000007', name: 'other-filigran-member' },
  { suffix: '000000000003', name: 'other-portal-capabilities-holder' },
  { suffix: '000000000004', name: 'other-organization-capabilities-holder' },
  { suffix: '000000000005', name: 'other-service-capabilities-holder' },
  { suffix: '000000000011', name: 'portal-holder-1' },
  { suffix: '000000000012', name: 'portal-holder-2' },
  { suffix: '000000000013', name: 'portal-holder-3' },
  { suffix: '000000000021', name: 'organization-holder-1' },
  { suffix: '000000000022', name: 'organization-holder-2' },
  { suffix: '000000000023', name: 'organization-holder-3' },
  { suffix: '000000000024', name: 'organization-holder-4' },
  { suffix: '000000000031', name: 'service-holder-1' },
  { suffix: '000000000032', name: 'service-holder-2' },
];

// A role per user that holds portal capabilities, with no capability at rest: the access matrix grants them
const PORTAL_ROLES = [
  {
    roleId: uuid('000000000103'),
    userId: uuid('000000000003'),
    name: 'access-matrix-other-portal-holder',
  },
  {
    roleId: uuid('000000000111'),
    userId: uuid('000000000011'),
    name: 'access-matrix-portal-holder-1',
  },
  {
    roleId: uuid('000000000112'),
    userId: uuid('000000000012'),
    name: 'access-matrix-portal-holder-2',
  },
  {
    roleId: uuid('000000000113'),
    userId: uuid('000000000013'),
    name: 'access-matrix-portal-holder-3',
  },
];

const insertUserWithPersonalSpaceOnly = async (knex, id, email) => {
  await knex('Organization')
    .insert({ id, name: email, personal_space: true })
    .onConflict('id')
    .ignore();
  await knex('User')
    .insert({
      id,
      email,
      salt: TEST_USER_SALT,
      password: TEST_USER_PASSWORD_HASH,
      first_name: 'John',
      last_name: 'Doe',
      selected_organization_id: id,
    })
    .onConflict('id')
    .ignore();
  await knex('User_Organization')
    .insert({ user_id: id, organization_id: id })
    .onConflict(['user_id', 'organization_id'])
    .ignore();
};

export async function seed(knex) {
  for (const { suffix, name } of FILIGRAN_MEMBERS) {
    await createUser({
      knex,
      email: `access-matrix-${name}@filigran.io`,
      userId: uuid(suffix),
      professional_organization_id: FILIGRAN_ID,
    });
  }

  // The platform admin belongs to no organization but its personal space
  const platformAdminId = uuid('000000000006');
  await insertUserWithPersonalSpaceOnly(
    knex,
    platformAdminId,
    'access-matrix-platform-admin@filigran.io'
  );
  await knex('User_RolePortal')
    .insert({ user_id: platformAdminId, role_portal_id: BYPASS_ROLE_ID })
    .onConflict(['user_id', 'role_portal_id'])
    .ignore();

  for (const { roleId, userId, name } of PORTAL_ROLES) {
    await knex('RolePortal')
      .insert({ id: roleId, name })
      .onConflict('id')
      .ignore();
    await knex('User_RolePortal')
      .insert({ user_id: userId, role_portal_id: roleId })
      .onConflict(['user_id', 'role_portal_id'])
      .ignore();
  }
}
