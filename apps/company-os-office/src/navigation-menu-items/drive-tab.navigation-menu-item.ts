import { defineNavigationMenuItem, NavigationMenuItemType } from 'twenty-sdk/define';

export const DRIVE_TAB_ID = '614ad5c2-851b-475d-8893-870474d413dc';

export default defineNavigationMenuItem({
  universalIdentifier: DRIVE_TAB_ID,
  name: 'Drive',
  icon: 'IconFolder',
  position: 1,
  type: NavigationMenuItemType.TAB,
});
