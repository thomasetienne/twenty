import { definePageLayout, PageLayoutTabLayoutMode, PageLayoutWidgetVerticalListHeightBehavior } from 'twenty-sdk/define';

export const DRIVE_TRASH_PAGE_ID = '59792fc0-d852-4109-a11f-162d23c7dce4';
export const DRIVE_TRASH_COMPONENT_ID = '6a7de88c-fac7-4462-9783-e7ad6ee56d0b';

export default definePageLayout({
  universalIdentifier: DRIVE_TRASH_PAGE_ID,
  name: 'Corbeille',
  type: 'STANDALONE_PAGE',
  tabs: [{
    universalIdentifier: '5876e01f-45db-4fc6-9c2a-a9127c36e2f2',
    title: 'Corbeille',
    position: 0,
    icon: 'IconTrash',
    layoutMode: PageLayoutTabLayoutMode.VERTICAL_LIST,
    widgets: [{
      universalIdentifier: 'd53b8574-dd3c-4e15-88f9-dea94db84a22',
      title: ' ',
      type: 'FRONT_COMPONENT',
      heightBehavior: PageLayoutWidgetVerticalListHeightBehavior.TAB_VIEWPORT,
      configuration: { configurationType: 'FRONT_COMPONENT', frontComponentUniversalIdentifier: DRIVE_TRASH_COMPONENT_ID },
    }],
  }],
});
