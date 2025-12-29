const storage = {
  get: async (key) => {
    const value = localStorage.getItem(key);
    return value ? { value } : null;
  },

  set: async (key, value) => {
    localStorage.setItem(key, value);
  },

  delete: async (key) => {
    localStorage.removeItem(key);
  }
};

window.storage = storage;
export default storage;
