import type { Doc } from '../_generated/dataModel';
import type { MutationCtx, QueryCtx } from '../_generated/server';
import { requireInstall } from './installAuth';

export type OwnerType = 'install' | 'user';

export interface Owner {
  install: Doc<'installs'>;
  ownerType: OwnerType;
  ownerKey: string;
}

/**
 * Resolves who owns progress, stamps and streaks for this install (§5 owner keys):
 * the signed-in parent account if the install is linked to one, otherwise the install itself.
 * Identity always comes from the secret install token, never from a client-supplied key.
 */
export async function requireOwner(ctx: QueryCtx | MutationCtx, installToken: string): Promise<Owner> {
  const install = await requireInstall(ctx, installToken);
  if (install.linkedUserKey) return { install, ownerType: 'user', ownerKey: install.linkedUserKey };
  return { install, ownerType: 'install', ownerKey: install.ownerKey };
}
