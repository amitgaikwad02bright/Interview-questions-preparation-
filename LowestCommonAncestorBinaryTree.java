public class LowestCommonAncestorBinaryTree {
    public TreeNode lowestCommonAncestor(TreeNode root, TreeNode p, TreeNode q) {
        System.out.println("current node" + (root != null ? root.val : " null "));

        if (root == null || root == p || root == q) {
            return root;
        }

        System.out.println("searching current node left " + (root.left != null ? root.left.val : " null "));

        TreeNode left = lowestCommonAncestor(root.left, p, q);
        // An internal node result means the left subtree already found the LCA.
        if (left != null && left != p && left != q) {
            return left;
        }

        System.out.println("searhing current node right " + (root.right != null ? root.right.val : " null "));

        TreeNode right = lowestCommonAncestor(root.right, p, q);
        // The right subtree may also have found the LCA.
        if (right != null && right != p && right != q) {
            return right;
        }

        if (left != null && right != null) {
            System.out.println("both left,right found");
            return root;
        }
        if(left != null) {
            System.out.println("left found");
        } else {
            System.out.println("right found");
        }
        return left != null ? left : right;
    }
}
