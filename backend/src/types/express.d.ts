declare global {
  namespace Express {
    interface Request {
      requestId: string;
      auth?: {
        userId: string;
        email: string;
        token: string;
      };
    }
  }
}

export {};
