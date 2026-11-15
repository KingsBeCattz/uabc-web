const avatarPhotos = [
  "https://heroui-assets.nyc3.cdn.digitaloceanspaces.com/avatars/blue.jpg",
  "https://heroui-assets.nyc3.cdn.digitaloceanspaces.com/avatars/green.jpg",
  "https://heroui-assets.nyc3.cdn.digitaloceanspaces.com/avatars/purple.jpg",
];

export function defaultAvatarFor(name: string) {
  return avatarPhotos[[...name].reduce((sum, letter) => sum + letter.charCodeAt(0), 0) % avatarPhotos.length];
}
