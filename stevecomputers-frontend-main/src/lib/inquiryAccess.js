const storageKey = "steve-computer-inquiry-access";

export const saveInquiryAccess = (access) => {
  sessionStorage.setItem(storageKey, JSON.stringify(access));
};

export const getInquiryAccess = () => {
  try {
    const value = sessionStorage.getItem(storageKey);
    return value ? JSON.parse(value) : null;
  } catch {
    return null;
  }
};

export const clearInquiryAccess = () => {
  sessionStorage.removeItem(storageKey);
};
