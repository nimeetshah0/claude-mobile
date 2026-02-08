import { Redirect } from 'expo-router';
import { useServerUrl } from '@/hooks/use-server-url';

export default function Index() {
  const { serverUrl } = useServerUrl();

  if (!serverUrl) {
    return <Redirect href="/settings" />;
  }

  return <Redirect href="/(main)/sessions" />;
}
