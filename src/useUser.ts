import { useEffect, useState } from 'react';
import { fetchUser, type User } from './api';

/** Who is signed in: undefined while we ask, null for a visitor. */
export function useUser() {
  const [user, setUser] = useState<User | null | undefined>(undefined);
  useEffect(() => {
    let left = false;
    fetchUser()
      .catch(() => null) // without the API everybody is a visitor
      .then((answer) => !left && setUser(answer));
    return () => {
      left = true;
    };
  }, []);
  return { user, setUser };
}
