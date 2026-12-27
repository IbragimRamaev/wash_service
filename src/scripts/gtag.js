/**
 * Официальный сниппет Google. Consent Mode распознаёт команду, только если в dataLayer
 * попал сам объект arguments, поэтому это обычный JavaScript, а не rest-параметры.
 * @type {(...args: unknown[]) => void}
 */
export const gtag = function () {
  window.dataLayer ??= [];
  window.dataLayer.push(arguments);
};
