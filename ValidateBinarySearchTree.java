public class ValidateBinarySearchTree {
     public boolean isValidBST(TreeNode root) {
        if(root == null ) {
            return true;
        }
        boolean isLeftValid = isValidBstNode(root.left, Long.MIN_VALUE, root.val);
        if(!isLeftValid)
            return  false;
        return isValidBstNode(root.right, root.val, Long.MAX_VALUE);
    }   

    private boolean isValidBstNode(TreeNode node, long min, long max) {
        if(node == null) {
            return true;
        }
        System.out.println(node.val + "," + min + ", "+max);
        if(node.val <= min || node.val >= max) {
            return false;
        }
        boolean isLeftTreeValid = isValidBstNode(node.left, min, node.val);
        if(!isLeftTreeValid)
            return  false;
        return isValidBstNode(node.right, node.val, max);
    }
}
