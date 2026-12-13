import { definePageLayout, PageLayoutTabLayoutMode, PageLayoutWidgetVerticalListHeightBehavior } from 'twenty-sdk/define';

export const DRIVE_PAGE_ID = 'ee5eddfb-056e-4355-9d8e-4e8d49459911';
export const DRIVE_COMPONENT_ID = '80d2f3ac-60a7-42d2-b236-3b4e7542d219';

export default definePageLayout({
  universalIdentifier: DRIVE_PAGE_ID,
  name: 'Fichiers',
  type: 'STANDALONE_PAGE',
  tabs: [{
    universalIdentifier: '6512fd80-54aa-4dec-8359-9bd1d9e26dbd',
    title: 'Fichiers',
    position: 0,
    icon: 'IconFolder',
    layoutMode: PageLayoutTabLayoutMode.VERTICAL_LIST,
    widgets: [{
      universalIdentifier: 'aed1c5af-bcee-45de-9f2d-c731e6416f3b',
      title: ' ',
      type: 'FRONT_COMPONENT',
      heightBehavior: PageLayoutWidgetVerticalListHeightBehavior.TAB_VIEWPORT,
      configuration: { configurationType: 'FRONT_COMPONENT', frontComponentUniversalIdentifier: DRIVE_COMPONENT_ID },
    }],
  }],
});
