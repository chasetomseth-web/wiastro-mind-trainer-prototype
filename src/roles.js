// Shared role checks. The Worker repeats every admin check on the server.
export const canAccessModeration = (user) => !!user && user.role === 'admin';
