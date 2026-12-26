// Testler gerçek projeye bağlanmaz; adres yalnızca istemcinin kurulabilmesi içindir.
process.env.EXPO_PUBLIC_SUPABASE_URL = 'https://test.supabase.co';
process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY = 'test';

// Canlı bağlantı da sahtedir; istemci WebSocket'i kurulurken seçer.
globalThis.WebSocket = require('./src/testing/fake-socket').FakeSocket;
