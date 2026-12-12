const generateOrderId = () => {
  const random = Math.floor(1000 + Math.random() * 9000);
  const date = new Date().getFullYear();
  return `SCW-${date}-${random}`;
};

module.exports = generateOrderId;