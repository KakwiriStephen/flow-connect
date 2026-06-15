import { extensions } from '@wix/astro/builders';

export default extensions.embeddedScript({
  id: 'cfa7e69a-362c-4b3a-97d9-6bcfeae53e47',
  name: 'FlowConnect UTM',
  placement: 'HEAD',
  scriptType: 'ANALYTICS',
  source: './extensions/site/embedded-scripts/utm-capture/utm-capture.html',
});
