// কাস্টমারের কাজের ধরন অনুযায়ী কোন এক্সেস আইডি দেখবেন (settings-এর key)
export const accessKey = (workType) => (workType === 'health' ? 'access_id_health' : 'access_id');
