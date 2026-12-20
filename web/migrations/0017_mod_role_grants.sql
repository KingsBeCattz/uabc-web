UPDATE users SET role = 'mod' WHERE lower(username) IN ('knfar54', 'kingsbecats') AND role NOT IN ('admin', 'staff');
